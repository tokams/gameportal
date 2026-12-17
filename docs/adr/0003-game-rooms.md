# 0003. Run ephemeral rooms behind the existing gateway

Accepted 2026-12-17. Supersedes the static server choice in [ADR 0001](0001-static-service.md). The ingress and [release transaction](0002-release-transactions.md) remain in place.

One unprivileged Node 24 process executes TypeScript, serves the local game client, answers `/ready` and handles `/socket` on 8080. Caddy terminates TLS. The server checks the exact public Origin and limits connections, handshakes, frame size, message rates, rooms and board history. A release probe exchanges the expected revision without creating a room. Use one replica while rooms are in memory.

## Ownership

A create request opens a display-owned room. The display credential lives in its tab's memory. Only the display receives the rotating two-minute invitation, which travels in a URL fragment. A `/join` controller exchanges it over the secure WebSocket, removes the fragment and saves its distinct player key in tab session storage. A reconnect replaces the old socket for that identity. Starting a match invalidates the invitation. Returning to the lobby issues a new one.

The server applies validated actions against a monotonic clock. Each match shuffles the connected roster. The deck spans replays. Each round has a new sequence space and progresses through a three-second countdown, 90 seconds of play and a six-second reveal. Only the first correct guess before expiry scores. Wrong replies are private and tagged by round and attempt. Names are bounded and validated before joining. The server does not persist boards, prompts, guesses or credentials.

The artist paints locally and sends normalized, ordered point batches. The server stores strokes and clear barriers for undo. It limits a board to 14,000 points and 750 history entries, with at most 320 points per second. The display receives deltas, plus full snapshots every 100 actions and on state changes. Reconnects and corrections reconstruct the permitted view. Guessers receive the length and their own feedback. The word reaches the artist at Go and everyone at reveal.

Loss of the display, current artist or last guesser pauses play. The timer resumes when the required connections return within 60 seconds. Otherwise the lobby reopens or the room closes if the display is absent. Idle lobbies and scoreboards expire after 15 minutes. A restart invalidates every credential. Mobile pages keep game input inside the visible viewport and release the captured pointer on cancel, blur, resize or loss of capture.

## Verification

The game tests exercise prompt privacy, scoring races, expiry and isolation. The browser test decodes the displayed QR and plays two turns with touch emulation. For physical acceptance use a TV or laptop with an iPhone and Android phone on Wi-Fi and cellular. Check swiping, drawing while rotated, keyboard focus after a miss, screen lock and rejoin, a second independent room and replay without scanning again.
