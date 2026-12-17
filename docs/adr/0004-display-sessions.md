# 0004. Keep the group on the shared screen

Accepted 2026-12-17. Replaces the invitation, ownership and match rules of [ADR 0003](0003-game-rooms.md). The private ingress, single Node process, origin checks, bounded board history and release transaction remain in place.

## Lifetimes

The home display creates a session as soon as its controllers and both catalogs are available. The join route resolves an invitation without creating a display. QR credentials travel in a URL fragment. A six-digit code is unique among live sessions, including those with admission closed. The server limits failed lookups to five per device and fifteen per source in a rolling minute. It also bounds resolved attempts and waiting forms per session. Only the display receives invitations. They last until reset or session termination.

Resolving an open invitation returns the locale, reserved avatar IDs, adult warning and admission status. The server checks admission again and assigns a nickname, character, stable index and separate credential atomically. A display shows its six digits throughout play. With space available, an invitation during a match resolves to a localized waiting screen with no seat, roster or match data. The server sends the join form when admission reopens.

Display and player credentials live in tab session storage. Display reloads request restoration. A live display cannot be replaced by a second socket. On a phone, a new QR fragment in an existing tab starts a new resolution. A matching seat credential gets the first chance to resume, even during play. If it has expired, resolve the scanned invitation again. A different room always uses its own invitation. An expired seat alone gives no evidence the whole session ended.

Connected displays have no idle deadline. Host absence for 60 seconds, explicit session end or server restart ends the session. Outside an active match disconnected seats expire after 60 seconds. During play the roster stays intact so a sleeping guesser can recover their seat even after a long absence.

## Shared match controls

The platform owns the code and red Exit game button on the display. A host request changes the room revision and replaces all role views with a confirmation phase. Only the host can confirm or cancel. Game actions and direct lobby or catalog switches are blocked during confirmation. The room suspends match advancement and subtracts the confirmation interval from subsequent module times, including input and snapshots. Host absence still uses real elapsed time. Cancel restores the match. Confirm disposes it and returns the same group to the selected lobby. A finished match can also return directly to the lobby or catalog.

The display chooses English or Polish. Every revision carries the session locale. Validate paired ICU keys and argument types before serving. Preload all released controllers and translations before opening a connection. No game switch downloads a module. An invalid bundle fails launch and a failed match constructor returns the group to its lobby. Versioned snapshots and match-specific actions keep an old controller from modifying a replacement game.

## Background music

The first confirmed display view starts one local music player. The player survives navigation, match changes and transient disconnects, and releases its stream at session end. Store only the mute preference in browser storage. The media element reports live playback and a display gesture can resume blocked autoplay. No room messages, game timing or controller requests depend on music.

The server inventories public M4As at startup and streams requested byte ranges from disk to keep the music library outside the container's in-memory static cache. The player shuffles without replacement and avoids repeating the last song at a shuffle boundary. Log playback errors, skip stalled or failed tracks and stop automatic retries after a library's worth of consecutive failures. The speaker button allows a manual retry.

## Draw & Guess

The session owns validated settings and per-seat consent. Admission is locked from launch through results. Adult play requires unanimous private opt-in. A roster change invalidates consent and a decline or exit to the catalog resets the rating to family. No prompt packs are static assets. A match owns scores, a shuffled deck for its filter combination, fair cycles, a private versioned offer and the board. Swapping a word does not advance the round. Accept starts a three-second countdown and Go starts one 90-second deadline. Only the artist sees the prompt before the six-second reveal. With hints off, other views receive no answer structure.

Play requires the display, the assigned artist and at least one online guesser. A sleeping artist pauses the match even if several guessers remain. Return to an unaccepted offer restores that offer. Running turns resume after a short countdown. After 60 seconds of required player absence the group returns to the lobby. Replay creates a new match. Games discards the finished match and keeps the same roster, invitation and sockets.

The phone keeps its code, nickname, and guess controls anchored above the software keyboard. The visual viewport limits the scrollable region. Guessing uses native text input with a centered underline or per-letter slots. A shared flag pair changes language on the display. The lobby summarizes the settings and the host applies a group of choices in one action.

## Verification

Run the checks in the README. The platform test uses a test-only two-role module. Browser tests cover both host languages and both phone locales, a name draft, portrait collision, reloads, code and QR joins, four hint/language combinations, darkening, touch input, rotation, reconnect, timed results and replay. Server tests cover 2, 7 and 8 seats, concurrent guesses, expiry, pack separation and consent. Physical acceptance still needs a Chromecast or laptop, iPhone and Android on Wi-Fi and cellular, including screen lock and a native-speaker vocabulary review.
