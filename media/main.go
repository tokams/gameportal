package main

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/x509"
	"encoding/base64"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
	"github.com/pion/logging"
	"github.com/pion/turn/v5"
	"github.com/pion/webrtc/v4"
)

const ip = "46.251.249.110"

type config struct {
	host   string
	public *net.UDPAddr
	turn   string
}

func configure(host, icePort, turnPort string) (config, error) {
	if host != "dev-gameportal.hereme.no" && host != "gameportal.hereme.no" {
		return config{}, fmt.Errorf("unknown signaling host %q", host)
	}
	ice, err := strconv.ParseUint(icePort, 10, 16)
	if err != nil || ice < 1024 || (ice >= 50000 && ice <= 50999) {
		return config{}, fmt.Errorf("invalid ICE port %q", icePort)
	}
	tcp, err := strconv.ParseUint(turnPort, 10, 16)
	if err != nil || tcp < 1024 {
		return config{}, fmt.Errorf("invalid TURN port %q", turnPort)
	}
	return config{host, &net.UDPAddr{IP: net.ParseIP(ip), Port: int(ice)}, turnPort}, nil
}

// TURN allocations are private sockets in this container. Only the ICE mux is reachable.
type localRelay struct {
	*turn.RelayAddressGeneratorPortRange
	dest, public *net.UDPAddr
}
type localSocket struct {
	net.PacketConn
	dest, public *net.UDPAddr
}

func (s localSocket) WriteTo(buf []byte, addr net.Addr) (int, error) {
	if addr.String() != s.public.String() {
		return 0, errors.New("not the media endpoint")
	}
	return s.PacketConn.WriteTo(buf, s.dest)
}
func (s localSocket) ReadFrom(buf []byte) (int, net.Addr, error) {
	for {
		n, a, err := s.PacketConn.ReadFrom(buf)
		if err != nil {
			return 0, nil, err
		}
		if a.String() == s.dest.String() {
			return n, s.public, nil
		}
	}
}
func (r localRelay) AllocatePacketConn(c turn.AllocateListenerConfig) (net.PacketConn, net.Addr, error) {
	socket, addr, err := r.RelayAddressGeneratorPortRange.AllocatePacketConn(c)
	if err != nil {
		return nil, nil, err
	}
	return localSocket{socket, r.dest, r.public}, addr, nil
}
func (r localRelay) AllocateListener(turn.AllocateListenerConfig) (net.Listener, net.Addr, error) {
	return nil, nil, errors.New("TCP relay disabled")
}
func (r localRelay) AllocateConn(turn.AllocateConnConfig) (net.Conn, error) {
	return nil, errors.New("TCP relay disabled")
}

type message struct {
	Type, ID, Room, SDP, Challenge string
	Send                           bool
}
type link struct {
	pc     *webrtc.PeerConnection
	room   string
	track  *webrtc.TrackLocalStaticRTP
	seq    uint16
	clock  uint32
	last   uint32
	source string
}
type grant struct {
	id    string
	until time.Time
}
type hub struct {
	sync.Mutex
	links  map[string]*link
	grants map[string]grant
	api    *webrtc.API
}

func (h *hub) close(id string) {
	h.Lock()
	l := h.links[id]
	delete(h.links, id)
	h.Unlock()
	if l != nil {
		if err := l.pc.Close(); err != nil {
			log.Print(err)
		}
	}
}
func (h *hub) forward(id string, l *link, t *webrtc.TrackRemote) {
	for {
		p, _, err := t.ReadRTP()
		if err != nil {
			if !errors.Is(err, io.EOF) {
				log.Print(err)
			}
			return
		}
		h.Lock()
		g := h.grants[l.room]
		if g.id == id && time.Now().Before(g.until) && h.links[id] == l {
			for _, out := range h.links {
				if out.room != l.room || out.track == nil {
					continue
				}
				// Keep a continuous Opus timeline across source switches.
				delta := p.Timestamp - out.last
				if out.source != id || delta > 48000 {
					delta = 960
				}
				out.source = id
				out.last = p.Timestamp
				out.clock += delta
				out.seq++
				packet := *p
				packet.SequenceNumber = out.seq
				packet.Timestamp = out.clock
				packet.Extension = false
				packet.Extensions = nil
				packet.CSRC = nil
				if err := out.track.WriteRTP(&packet); err != nil {
					log.Print(err)
				}
			}
		}
		h.Unlock()
	}
}
func (h *hub) offer(m message) (string, error) {
	if strings.Count(m.SDP, "\nm=") != 1 || !strings.Contains(m.SDP, "\nm=audio ") || !strings.Contains(m.SDP, "opus/48000/2") {
		return "", errors.New("expected one Opus track")
	}
	pc, err := h.api.NewPeerConnection(webrtc.Configuration{})
	if err != nil {
		return "", err
	}
	ok := false
	defer func() {
		if !ok {
			if e := pc.Close(); e != nil {
				log.Print(e)
			}
		}
	}()
	l := &link{pc: pc, room: m.Room}
	if m.Send {
		pc.OnTrack(func(t *webrtc.TrackRemote, _ *webrtc.RTPReceiver) {
			if t.Codec().MimeType == webrtc.MimeTypeOpus {
				h.forward(m.ID, l, t)
			}
		})
	} else {
		l.track, err = webrtc.NewTrackLocalStaticRTP(webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeOpus, ClockRate: 48000, Channels: 2}, "voice", "remote")
		if err != nil {
			return "", err
		}
		sender, e := pc.AddTrack(l.track)
		if e != nil {
			return "", e
		}
		go func() {
			for {
				if _, _, e := sender.ReadRTCP(); e != nil {
					return
				}
			}
		}()
	}
	// ICE lite learns the remote address only from authenticated connectivity checks.
	var lines []string
	for _, line := range strings.Split(m.SDP, "\n") {
		if !strings.HasPrefix(line, "a=candidate:") {
			lines = append(lines, line)
		}
	}
	if err = pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeOffer, SDP: strings.Join(lines, "\n")}); err != nil {
		return "", err
	}
	answer, err := pc.CreateAnswer(nil)
	if err != nil {
		return "", err
	}
	done := webrtc.GatheringCompletePromise(pc)
	if err = pc.SetLocalDescription(answer); err != nil {
		return "", err
	}
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		return "", errors.New("ICE timeout")
	}
	h.Lock()
	h.links[m.ID] = l
	h.Unlock()
	ok = true
	return pc.LocalDescription().SDP, nil
}
func serve(cfg config, api *webrtc.API, key ed25519.PrivateKey, secret string) error {
	ctx := context.Background()
	c, _, err := websocket.Dial(ctx, "wss://"+cfg.host+"/media", &websocket.DialOptions{HTTPHeader: http.Header{"Origin": {"https://" + cfg.host}}})
	if err != nil {
		return err
	}
	defer c.CloseNow()
	h := hub{api: api, links: map[string]*link{}, grants: map[string]grant{}}
	defer func() {
		for id := range h.links {
			h.close(id)
		}
	}()
	var challenge message
	if err = wsjson.Read(ctx, c, &challenge); err != nil {
		return err
	}
	sig := ed25519.Sign(key, []byte("gameportal-voice:"+challenge.Challenge))
	if err = wsjson.Write(ctx, c, map[string]string{"signature": base64.StdEncoding.EncodeToString(sig)}); err != nil {
		return err
	}
	log.Printf("sent identity proof to %s", cfg.host)
	for {
		var m message
		read, cancel := context.WithTimeout(ctx, 20*time.Second)
		err = wsjson.Read(read, c, &m)
		cancel()
		if err != nil {
			return err
		}
		switch m.Type {
		case "grant":
			h.Lock()
			if m.ID == "" {
				delete(h.grants, m.Room)
			} else {
				h.grants[m.Room] = grant{m.ID, time.Now().Add(4 * time.Second)}
			}
			h.Unlock()
		case "close":
			h.close(m.ID)
		case "offer":
			answer, e := h.offer(m)
			if e != nil {
				log.Printf("offer failed: %v", e)
			}
			if err = wsjson.Write(ctx, c, map[string]string{"type": "answer", "id": m.ID, "sdp": answer}); err != nil {
				return err
			}
		case "ice":
			user, password, e := turn.GenerateLongTermTURNRESTCredentials(secret, m.ID, 30*time.Minute)
			if e != nil {
				return e
			}
			if err = wsjson.Write(ctx, c, map[string]string{"type": "ice", "id": m.ID, "username": user, "credential": password, "urls": "turn:" + ip + ":" + cfg.turn + "?transport=tcp"}); err != nil {
				return err
			}
		case "pulse":
			if err = wsjson.Write(ctx, c, map[string]string{"type": "pulse"}); err != nil {
				return err
			}
		default:
			return fmt.Errorf("invalid command %q", m.Type)
		}
	}
}
func main() {
	cfg, err := configure(os.Getenv("VOICE_HOST"), os.Getenv("ICE_PORT"), os.Getenv("TURN_PORT"))
	if err != nil {
		log.Fatal(err)
	}
	public := cfg.public
	data, err := os.ReadFile("/identity.pem")
	if err != nil {
		log.Fatal(err)
	}
	block, _ := pem.Decode(data)
	if block == nil {
		log.Fatal("invalid key")
	}
	key, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		log.Fatal(err)
	}
	route, err := net.Dial("udp4", public.String())
	if err != nil {
		log.Fatal(err)
	}
	local := route.LocalAddr().(*net.UDPAddr).IP
	if err = route.Close(); err != nil {
		log.Fatal(err)
	}
	addr := &net.UDPAddr{IP: local, Port: public.Port}
	socket, err := net.ListenUDP("udp4", addr)
	if err != nil {
		log.Fatal(err)
	}
	logger := logging.NewDefaultLoggerFactory()
	settings := webrtc.SettingEngine{}
	settings.SetLite(true)
	settings.SetNetworkTypes([]webrtc.NetworkType{webrtc.NetworkTypeUDP4})
	settings.SetICEUDPMux(webrtc.NewICEUDPMux(logger.NewLogger("mux"), socket))
	settings.SetNAT1To1IPs([]string{ip}, webrtc.ICECandidateTypeHost)
	engine := &webrtc.MediaEngine{}
	if err = engine.RegisterCodec(webrtc.RTPCodecParameters{RTPCodecCapability: webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeOpus, ClockRate: 48000, Channels: 2, SDPFmtpLine: "minptime=10;useinbandfec=1"}, PayloadType: 111}, webrtc.RTPCodecTypeAudio); err != nil {
		log.Fatal(err)
	}
	api := webrtc.NewAPI(webrtc.WithSettingEngine(settings), webrtc.WithMediaEngine(engine))
	secret := rand.Text()
	tcp, err := net.Listen("tcp4", ":"+cfg.turn)
	if err != nil {
		log.Fatal(err)
	}
	relay := localRelay{&turn.RelayAddressGeneratorPortRange{RelayAddress: public.IP, Address: local.String(), MinPort: 50000, MaxPort: 50999}, addr, public}
	server, err := turn.NewServer(turn.ServerConfig{LoggerFactory: logger, Realm: cfg.host,
		AuthHandler:     turn.LongTermTURNRESTAuthHandler(secret, logger.NewLogger("turn")),
		ListenerConfigs: []turn.ListenerConfig{{Listener: tcp, RelayAddressGenerator: relay, PermissionHandler: func(_ net.Addr, peer net.IP) bool { return peer.Equal(public.IP) }}}})
	if err != nil {
		log.Fatal(err)
	}
	defer server.Close()
	for {
		log.Print(serve(cfg, api, key.(ed25519.PrivateKey), secret))
		time.Sleep(4 * time.Second)
	}
}
