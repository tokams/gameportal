# Changelog

## 2026-12-17

- Fixed the dark drawing board on TVs with automatic browser darkening. The shared display and artist now paint the same opaque white background beneath the ink.
- Added six-digit lobby codes alongside QR invitations. Players can join from the homepage or select a game and choose to host or join. Incorrect code lookups are rate limited.

- Added the phone-safe catalog and Draw & Guess for 2 to 8 players, including QR invitations, live drawing, private guessing, reconnects and replay. Replaced the static container with a Node room server and added WebSocket release verification.
- Added deployment planning, checksum-verified releases, HTTPS promotion, rollback and interrupted-release recovery. The Docker rehearsal exercises a private gateway with a local CA.
- Added the Release A welcome page with local pixel art, a revision-aware Nginx image, private Compose service and local build and HTTP checks.
