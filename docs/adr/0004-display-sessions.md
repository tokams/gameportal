# 0004. Keep the group on the shared screen

Accepted 2026-12-17. Replaces the invitation, ownership and match rules of [ADR 0003](0003-game-rooms.md). The private ingress, single Node process, origin checks, bounded board history and release transaction remain in place.

## Lifetimes

The home display creates a session as soon as its controllers and both catalogs are available. The join route resolves an invitation without creating a display. QR credentials travel in a URL fragment. A six-digit code is unique among live sessions, including those with admission closed. The server limits failed lookups to five per device and fifteen per source in a rolling minute. It also bounds resolved attempts and waiting forms per session. Only the display receives invitations. They last until reset or session termination.

Resolving an open invitation returns the locale, reserved avatars with their owner names, adult warning and admission status. The server checks admission again and assigns a nickname, character, stable index and separate credential atomically. The display receives the invitation and digits only when admission is open. Entering a match or filling the room hides both. With space available, an invitation during a match resolves to a localized waiting screen with no seat, roster or match data. The server sends the join form when admission reopens.

Display and player credentials live in tab session storage. Display reloads request restoration. A live display cannot be replaced by a second socket. On a phone, a new QR fragment in an existing tab starts a new resolution. A matching seat credential gets the first chance to resume, even during play. If it has expired, resolve the scanned invitation again. A different room always uses its own invitation. An expired seat alone gives no evidence the whole session ended.

Connected displays have no idle deadline. Host absence for 60 seconds, explicit session end or server restart ends the session. Outside an active match disconnected seats expire after 60 seconds. During play the roster stays intact so a sleeping guesser can recover their seat even after a long absence.

## Orbit invitations and phones

Updated 2026-12-19. Each physical display in [ADR 0007](0007-multi-room.md) owns one phone invitation. On creation or reset the room encodes the full URL with its fragment once. The server derives a plain PNG with four light modules of margin and a movie overlay from the same matrix. Only an eligible display receives its link, six digits, still image and an independent random video ticket. A phone never receives these fields.

On Chromecast both the wrapper and TV Bro showed an apparent reload at the transition from whirlpool to QR. Reducing the particle count did not resolve the report. The specific failure remains undiagnosed. Move invitation rendering to the server so the display can use native video playback. Retain the full Orbit motion by filming the room-independent simulation offline at 640×640 and 30 fps for the two supported sizes. Keep the 37×37 and 41×41 films in the server image. Precomputation keeps per-frame particle work off the shared relay as well as the TV.

The TV requests `GET /invitation.mp4` with a bearer ticket. Check membership, connection and open admission again when the request reaches the encoder. A reset, room closure or display removal invalidates the old ticket. Keep the credentials, grid, still and personalized movie out of URLs, logs and persistent caches. The independent ticket is sent only in the authorization header. Serve with `Cache-Control: no-store`. FFmpeg receives the RGBA overlay on standard input and emits a silent H.264 MP4 through standard output. Only the non-secret backgrounds are files. Limit rendering to one process at a time, eight waiting requests and 12 seconds per render. Cancel on disconnect. Exercise video creation alongside an active Race under the relay limits.

The initial water layers cover loading. The display keeps one movie in memory, starts a fresh invitation at zero and replays only the readable section from 3.8 seconds. Reuse it between compact and enlarged views. Pause during plain mode or when hidden. Release video resources on disconnection, match entry, loss of admission or replacement. A returning invitation within the page starts formed. A reload can restore the room and replay the introduction.

Use the server PNG for reduced motion, other grid sizes, failed downloads, decoder failures, 20 seconds without a complete movie or a six-second playback stall. If autoplay needs a gesture, show the PNG and try the movie on the next remote interaction. The plain shortcut and six digits remain independent of the encoder. See [invitation modules](../../README.md#invitation-modules).

Seat order determines the side of the gate and the landing spot. Joining phones only receive the public names and occupied portraits they need to pick a Ludek. A player can send an identify action for their own character. A reconnect restores the seat without a new flight. The display handles EN and PL, gear actions and the roster. The phone keeps its local nickname, character and collection drafts until admission.

## Directional input on the display

Updated 2026-12-18. A single web navigation controller owns the active display surface, focus, arrow handling and same-document Back history. Each surface describes its root, initial target, depth and Back action. The shelf and lobby supply explicit rows. Menus, settings, keypad and game controls use their rendered rows. Stable control identities restore local focus after a new snapshot. An unavailable target gives way to a surviving neighbor. Only the host’s existing highlight action is shared.

Opening a modal restricts keyboard and pointer input to its controls. Local confirmations use a web dialog so every display can reach both choices. The match exit decision still comes from the authoritative room view. Escape and browser history dispatch the same Back action. At the shelf root there is no extra history entry. [ADR 0005](0005-android-tv.md) still applies to the Android wrapper. Phone input and server permissions are unchanged.

## Shared match controls

The platform owns the red exit control on the display. A host request changes the room revision and replaces all role views with a confirmation phase. Only the host can confirm or cancel. Game actions and direct lobby or catalog switches are blocked during confirmation. The room suspends match advancement and subtracts the confirmation interval from subsequent module times, including input and snapshots. Host absence still uses real elapsed time. Cancel restores the match. Confirm disposes it and returns the same group to the selected lobby. A finished match can also return directly to the lobby or catalog.

The display chooses English or Polish. Every revision carries the session locale. Validate paired ICU keys and argument types before serving. Preload all released controllers and translations before opening a connection. No game switch downloads a module. An invalid bundle fails launch and a failed match constructor returns the group to its lobby. Versioned snapshots and match-specific actions keep an old controller from modifying a replacement game.

## Background music

The first confirmed display view starts one local music player. The player survives navigation, match changes and transient disconnects, and releases its stream at session end. Store only the mute preference in browser storage. The media element reports live playback and a display gesture can resume blocked autoplay. No room messages, game timing or controller requests depend on music.

The server inventories public M4As at startup and streams requested byte ranges from disk to keep the music library outside the container's in-memory static cache. The player shuffles without replacement and avoids repeating the last song at a shuffle boundary. Log playback errors, skip stalled or failed tracks and stop automatic retries after a library's worth of consecutive failures. The speaker button allows a manual retry.

## Draw & Guess

The session owns validated settings and per-seat consent. Admission is locked from launch through results. Adult play requires unanimous private opt-in. A roster change invalidates consent and a decline or exit from the game resets the rating to family. No prompt packs are static assets. A match owns scores, a shuffled deck for its filter combination, fair cycles, a private versioned offer and the board. Swapping a word does not advance the round. Accept starts a three-second countdown and Go starts one 90-second deadline. Only the artist sees the prompt before the six-second reveal. With hints off, other views receive no answer structure.

Play requires the display, the assigned artist and at least one online guesser. A sleeping artist pauses the match even if several guessers remain. Return to an unaccepted offer restores that offer. Running turns resume after a short countdown. After 60 seconds of required player absence the group returns to the lobby. Replay creates a new match. Games discards the finished match and keeps the same roster, invitation and sockets.

The phone keeps its code, nickname, and guess controls anchored above the software keyboard. The visual viewport limits the scrollable region. Guessing uses native text input with a private text field or per-letter slots. The display language switch applies across the room. The lobby summarizes the settings and the host applies a group of choices in one action.

## Don’t Press It!

The practice round has two seats and no timer. The first seat controls the Chicken switch, the second controls the Banana dial. Each reads the instruction for the opposite seat. The server owns the dial value, completed repairs and pause deadline. A wrong value gets a private retry. A correct repair locks the control exactly once and checks the opposite instruction. The shared screen gets progress without the instructions or dial. Disconnecting either seat pauses both controls for up to 60 seconds. On expiry the room discards the match and reopens the lobby.

## Verification

Run the checks in the README. The platform test uses a test-only two-role module. Browser tests cover both host languages and both phone locales, a name draft, portrait collision, reloads, code and QR joins, four hint/language combinations, darkening, touch input, rotation, reconnect, timed results and replay. Server tests cover 2, 7 and 8 seats, concurrent guesses, expiry, pack separation and consent. Physical acceptance still needs a Chromecast or laptop, iPhone and Android on Wi-Fi and cellular, including screen lock and a native-speaker vocabulary review.
