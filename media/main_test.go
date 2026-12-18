package main

import (
	"github.com/pion/turn/v5"
	"net"
	"testing"
)

func TestRelayRestrictsDestination(t *testing.T) {
	dest, err := net.ListenUDP("udp4", &net.UDPAddr{IP: net.IPv4(127, 0, 0, 1)})
	if err != nil {
		t.Fatal(err)
	}
	defer dest.Close()
	generator := localRelay{&turn.RelayAddressGeneratorPortRange{RelayAddress: public.IP, Address: "127.0.0.1", MinPort: 50000, MaxPort: 50999}, dest.LocalAddr().(*net.UDPAddr)}
	if err = generator.Validate(); err != nil {
		t.Fatal(err)
	}
	conn, _, err := generator.AllocatePacketConn(turn.AllocateListenerConfig{Network: "udp4"})
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	if _, err = conn.WriteTo([]byte("a"), &net.UDPAddr{IP: public.IP, Port: 443}); err == nil {
		t.Fatal("permitted another port")
	}
	if _, err = conn.WriteTo([]byte("a"), public); err != nil {
		t.Fatal(err)
	}
}
