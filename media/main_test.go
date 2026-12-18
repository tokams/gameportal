package main

import (
	"github.com/pion/turn/v5"
	"net"
	"testing"
)

func TestConfiguration(t *testing.T) {
	for _, args := range [][3]string{
		{"", "49160", "3479"},
		{"example.org", "49160", "3479"},
		{"gameportal.hereme.no", "50000", "3480"},
		{"dev-gameportal.hereme.no", "49160", "65536"},
	} {
		if _, err := configure(args[0], args[1], args[2]); err == nil {
			t.Fatalf("accepted invalid environment %v", args)
		}
	}
}

func TestRelayRestrictsDestination(t *testing.T) {
	dev, err := configure("dev-gameportal.hereme.no", "49160", "3479")
	if err != nil {
		t.Fatal(err)
	}
	prod, err := configure("gameportal.hereme.no", "49161", "3480")
	if err != nil {
		t.Fatal(err)
	}
	checkRelay(t, dev.public, prod.public)
	checkRelay(t, prod.public, dev.public)
}

func checkRelay(t *testing.T, public, other *net.UDPAddr) {
	t.Helper()
	dest, err := net.ListenUDP("udp4", &net.UDPAddr{IP: net.IPv4(127, 0, 0, 1)})
	if err != nil {
		t.Fatal(err)
	}
	defer dest.Close()
	generator := localRelay{&turn.RelayAddressGeneratorPortRange{RelayAddress: public.IP, Address: "127.0.0.1", MinPort: 50000, MaxPort: 50999}, dest.LocalAddr().(*net.UDPAddr), public}
	if err = generator.Validate(); err != nil {
		t.Fatal(err)
	}
	conn, _, err := generator.AllocatePacketConn(turn.AllocateListenerConfig{Network: "udp4"})
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	if _, err = conn.WriteTo([]byte("a"), other); err == nil {
		t.Fatal("permitted the other environment's ICE endpoint")
	}
	if _, err = conn.WriteTo([]byte("a"), public); err != nil {
		t.Fatal(err)
	}
}
