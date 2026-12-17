# 0004. Keep the group on the shared screen

Accepted 2026-12-17. Replaces the invitation, ownership and match rules of [ADR 0003](0003-game-rooms.md). The private ingress, single Node process, origin checks, bounded board history and release transaction remain in place.

## Lifetimes

The home display creates a session as soon as its controllers and both catalogs are available. The join route resolves an invitation without creating a display. QR credentials travel in a URL fragment. A six-digit code is unique among live sessions, including those with admission closed. The server limits failed lookups to five per device and fifteen per source in a rolling minute. It also bounds resolved attempts and waiting forms per session. Only the display receives invitations. They last until reset or session termination.

Resolving an invitation returns the locale, reserved avatar IDs, adult warning and admission status. The server checks admission again and assigns a nickname, character, stable index and separate credential atomically. Display and player credentials live in tab session storage. Only display reloads request automatic restoration on page load. A live display cannot be replaced by a second socket. Seats and the display have a 60-second absence limit. Idle catalog, lobby and results screens expire after 15 minutes. Server restart loses the session.

The display chooses English or Polish. Every revision carries the session locale. Validate paired ICU keys and argument types before serving. Preload all released controllers and translations before opening a connection. No game switch downloads a module. An invalid bundle fails launch and a failed match constructor returns the group to its lobby. Versioned snapshots and match-specific actions keep an old controller from modifying a replacement game.

## Draw & Guess

The session owns validated settings and per-seat consent. Admission is locked from launch through results. Adult play requires unanimous private opt-in. A roster change invalidates consent and a decline or exit to the catalog resets the rating to family. No prompt packs are static assets. A match owns scores, a shuffled deck for its filter combination, fair cycles, a private versioned offer and the board. Swapping a word does not advance the round. Accept starts a three-second countdown and Go starts one 90-second deadline. Only the artist sees the prompt before the six-second reveal. With hints off, other views receive no answer structure.

A display, artist or last guesser disconnect pauses play. Return to an unaccepted offer restores that offer. Running turns resume after a short countdown. Expiry closes the session if the display is gone or returns the group to the lobby. Replay creates a new match. Games discards the match and keeps the same roster, invitation and sockets.

## Verification

Run the checks in the README. The platform test uses a test-only two-role module. Browser tests cover both host languages and both phone locales, a name draft, portrait collision, reloads, code and QR joins, four hint/language combinations, darkening, touch input, rotation, reconnect, timed results and replay. Server tests cover 2, 7 and 8 seats, concurrent guesses, expiry, pack separation and consent. Physical acceptance still needs a Chromecast or laptop, iPhone and Android on Wi-Fi and cellular, including screen lock and a native-speaker vocabulary review.
