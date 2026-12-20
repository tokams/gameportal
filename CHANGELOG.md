# Changelog

## Unreleased

- Entering a room code keeps a small camera preview above the field. Closing the keyboard resumes scanning at the selected zoom. A small portal replaces the preview if camera access is denied.

- The phone QR scanner offers 1×, 2×, 3× and 4× zoom. It uses the current camera’s zoom when available and crops locally so scanning follows the preview.

- The TV camera pulls back and pans across one continuous landscape when entering a game. The portal stays anchored to its steps in both layouts. Chromecast loads a smaller texture, movement uses transforms and game previews wait for the pan before animating.

- The six games share a persistent TV lobby with immediate settings, live previews, a reversible portal pan and per-display mirroring. Players shows seat controls and TVs owns Race display names. Category Rush adds a draft picker and remembers each mode’s clock.
- Fresh phone visits open the controller with local QR scanning and six-digit entry. Display and controller resumes, linked screens and match controls keep their existing session paths.

- All six games share Tower Drop’s interface controls, bilingual settings, confirmations and results actions. The TV Players menu lists seats and rooms throughout play. It warns the host before a removal would end the match.

- Snout Scouts now uses one analog stick, automatic pitch and procedural dog movement tied to travel.

- The relay runs precompiled server modules with V8 memory savings and keeps one copy of the Race island per simulation.

- Large public assets stream from the image in 32 KiB chunks to leave room for simulation startup during concurrent joins.

- Added Snout Scouts / Psi trop with two hunt modes, up to four local views per TV, duplicate picks of Kaziu, Dobi and Fredziu, and a low-poly Sunpatch House. Race and Snout Scouts share a single worker allowance on constrained hosts.

- The mobile character picker keeps its full four-column grid below the theme controls. Category Rush award styles now apply only inside the finale.

- Added Tower Drop / Wieża for 2–8 players. Classic and Breakaway share a server simulation, a pixel-art TV scene and a one-button phone controller. The host can choose mixed blocks, round count and a height goal.

- Category Rush draws a fresh random category and playable letter for each round. The ceremony opens with player statistics and earned awards, then reveals the scores, adds prize points and animates the final podium.

- Category Rush now reveals each place behind theatre curtains. Avatars take the spotlight for 3.1–4.5 seconds before settling into the scoreboard. All 56 distinctions and 20 categories have individual icons on TV and phone.

- Category Rush now ends with a synchronized podium reveal, match awards, bonus breakdown and final standings. The host can skip the show and browse every award with the remote. Phones show personal statistics and partners. Classic and Rush keep their existing round scores.

- Category Rush slows the Classic score reveals. A disconnected player can use their TV’s room code and host approval to return from a new tab. The in-game Players menu lets the host remove a player with the TV remote.

- Category Rush now waits for phone confirmations after each round in both modes. Classic shows live submission status, groups matching words on the TV, and gives the first correct final answer a two-point bonus. Phones can edit saved answers, review their own points and undo readiness. The English and Polish interfaces use the supplied sounds, Nunito and Titan One.

- Category Rush can verify and stage the private Polish Full dictionary as one reviewable draft. Studio shows provenance, conflicts and confirmed bulk additions. Extended words use release-scoped exact lookup. Back up the v1 database before the schema upgrade and follow the [staging guide](docs/runbooks/dictionary.md#stage-the-polish-full-bundle).

- Classic results show the submitted spelling alongside the dictionary match on linked TVs and each player’s own phone. A missed word remains visible, and a missing submission is labeled separately.

- Added the bilingual Admin Studio with operator sign-in and a private Category Rush studio for offline imports, evidence review, testing, publication and rollback. SQLite storage now needs a persistent volume per environment. See the [operator guide](docs/runbooks/dictionary.md).
- Added Classic scoring across linked rooms alongside Rush. Hosts can choose categories, independent timers and spelling rules. Matches keep their starting release. The privacy copy describes grouped unrecognized guesses.

- Added a 24-hour Android TV download at `/gameportal.apk` for each site. Operators publish the signed Dev and Production installers independently after verifying the web release.

- Added the Gameportal privacy policy in English and Polish at `/privacy` and `/privacy/pl`. TV Settings opens a scrollable copy without leaving the session. Phones link to the public pages before joining.

- Updated the Android TV launcher icon and banner to match the circular portal. The wrapper now builds and verifies a signed Google Play bundle alongside the direct APK. Added English and Polish listing copy and a manual submission checklist.

- Enabled Race / Wyścigi on the production shelf with the same shared lobby, phone garages, Solvik courses and live racing as Dev. The standalone playground and benchmarks stay on Dev and loopback.

- Reduced peak memory on both sites by preparing the physics engine before loading portal assets and keeping TV meshes out of the simulation. Each site can run one shared race at a time. Other hosts can retry with their setup intact.

- Restored Orbit’s full particle animation and round markers. TVs now display server-generated GIFs for the opening swirl and the readable loop without video controls or local QR drawing. A plain PNG and manual entry remain available during loading.

- Added Orbit to each TV’s phone invitation. The animated QR keeps moving after it forms. Plain scanning and six-digit entry work immediately. The [renderer and encoder](README.md#invitation-modules) can be replaced independently.

- Integrated [Race](docs/race.md#shared-racing) into the dev and loopback Gameportal room. Host TVs configure Solvik, phones customize karts and each TV draws its own cameras from one shared simulation. Added loading acknowledgements, spectator audio permissions and shared results. [ADR 0009](docs/adr/0009-race-rooms.md) describes the session lifecycle.

- Added [Solvik](docs/solvik.md) to Race with free exploration, seven events, English and Polish map previews, split-screen driving and per-wheel terrain handling. Added deterministic island builds, a local desktop editor, automated validation and performance diagnostics. See [ADR 0008](docs/adr/0008-race-worlds.md).

- Added [Quick race and 200 m sprint](docs/race.md) for one or two local drivers. Choose a body, tyres and throttle per seat. Race six or seven bots for three laps, spectate and rematch, or compare timed launches and swap builds.
- Added rolling tyres, clearer road surfaces and a new power curve that preserves the original Balanced launch and sustains 100 km/h on level asphalt. The original path comparison, physics comparison and saved playground settings remain available.
- Added a loopback-only server with optional automatic restarts via `local:watch` and a focused Race test command.

- Localized Race / Wyścigi for the dev shelf. The original `/fjord-run/` reference stays available. Added the [Rapier playground](docs/race.md) with retry, three rear-grip presets, local tuning and a separate eight-kart comparison reporting frame intervals, step time and discarded time. Only the two physics documents allow WebAssembly.

- Added [Fjord Run](docs/runbooks/releases.md#fjord-run-on-dev) on dev and loopback. Compare eight local karts in single and split WebGL views with a shared resolution, D-pad controls and a frame timing report. Normal portal sessions load no benchmark assets.
- Connect TVs on the eighth digit with a five-minute single-use code. See online rooms and manage departures directly from the shelf, lobby, match or scores. Linking preserves the host session and checks the joining roster before disconnecting its players.
- Added local headphones controls and a compact speaker summary. Phone microphones now support first-hold permission, one-tap hands-free takeover, temporary overrides and inline Retry. Interrupted capture requires a fresh gesture.
- Kept Category Rush answers and Send on one row above the measured voice bar. Added English and Polish short-viewport checks for all three games. Release the web client and server together as described in ADR 0007.

## 2026-12-18

- Added Category Rush (Państwa Miasta) for 2–8 players, with English and Polish answer lists, timed category and letter draws, private retries and one point for the fastest accepted answer.

- Added shared display navigation for D-pad and keyboard, a mint focus ring, local focus restoration and one-layer Back handling. Game settings, pairing, voice and match controls use the same navigation. Added English and Polish keyboard journeys and a separate Chromecast checklist.

- Enabled the same multi-TV pairing, local invitations, shared games and WebRTC voice on dev and production. Each site uses its own authenticated forwarder and restricted TURN endpoint. See ADR 0007.

- Added explicit dev and production release targets with independent recovery and promotion of the tested image.
- Added a standalone [Android TV wrapper](wrapper/README.md) with a fullscreen WebView, remote navigation, same-origin checks, a focused Retry screen and a local signed APK build.
- Implemented the Arcane shelf, shared lobby, bilingual host controls, roster, Ludek arrivals and phone character collections.
- Added live Arcane and plain invitations from one room URL, with a reduced-motion path and an enlarged view. Full rooms and active games hide both QR and digits.
- Updated Draw & Guess controllers, whiteboard layout and private guessing. Exiting a match restores family mode.
- Added the two-player Don’t Press It! practice round with private instructions, replay and disconnect recovery.

## 2026-12-17

- Added a continuous nine-track M4A shuffle to the shared display, with a speaker button, remembered mute and no music requests from controller phones.

- Removed the connected display's idle timeout. Rescanning a QR in a reused phone tab now resumes a matching seat or resolves the new invitation. A sleeping guesser retains their place during play. Artist loss pauses the game.
- Added shared in-game room codes, a waiting screen for newcomers, and a host exit confirmation that pauses everyone until cancellation or return to the lobby.
- Updated the catalog, lobby, character picker and Draw & Guess screens from the wireframes. Added Polish and English flags, visible session controls, direct settings choices and stable keyboard layouts with centered guesses or individual letter slots.

- Added persistent display sessions, host-controlled English and Polish, stable invitations, 24 avatars and a shared catalog and lobby.
- Updated Draw & Guess with private offers, optional letter hints, filtered bilingual family and adult packs, unanimous adult consent, fair drawing turns and a resumable timer.

- Fixed the dark drawing board on TVs with automatic browser darkening. The shared display and artist now paint the same opaque white background beneath the ink.
- Added six-digit lobby codes alongside QR invitations. Players can join from the homepage or select a game and choose to host or join. Incorrect code lookups are rate limited.

- Added the phone-safe catalog and Draw & Guess for 2 to 8 players, including QR invitations, live drawing, private guessing, reconnects and replay. Replaced the static container with a Node room server and added WebSocket release verification.
- Added deployment planning, checksum-verified releases, HTTPS promotion, rollback and interrupted-release recovery. The Docker rehearsal exercises a private gateway with a local CA.
- Added the Release A welcome page with local pixel art, a revision-aware Nginx image, private Compose service and local build and HTTP checks.
