# Gameportal

Open [Gameportal](https://gameportal.hereme.no/) on the shared screen and choose **Draw & Guess** → **Host game**. Each of 2–8 players can scan the QR code or enter the six digits shown below it. On a phone, tap **Join game** on the homepage or choose **Draw & Guess** → **Join with code**. Enter a nickname and tap **Join**.

Start from the shared screen. Only the artist's phone gets the word. Guessers type on their phones and watch the shared board. The last letter submits automatically. The code stays the same until the game starts or the room closes. Returning to the lobby issues a fresh code.

## Local development

Use Node.js 24, npm and Git. Chrome is used by the touch browser test. The release rehearsal also needs a local Linux Docker Engine with Compose.

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd test
npm.cmd run test:browser
npm.cmd run test:docker
```

To preview in several tabs on one computer, run the following and open [the catalog](http://127.0.0.1:8080/). Click the lobby QR to open a controller in another tab. For physical phones use an origin reachable from all devices. Use HTTPS outside local development.

```powershell
$env:PORTAL_ORIGIN = "http://127.0.0.1:8080"
npm.cmd start
```

## Layout

- `server/main.ts` serves the public directory, readiness and the origin-checked WebSocket endpoint.
- `server/room.ts` owns admissions, credentials, presence, lifetime and role-specific delivery.
- `games/draw-and-guess/server/` owns the deck, match state, deadlines and drawing history. The word file stays server-side.
- `public/app.js` renders server views. The local controls handle keyboard composition and immediate drawing. `public/pointer.js` captures a single finger and releases input on interruption.

The catalog and controller occupy the visible viewport. The app prevents page dragging during play and leaves native keyboard and browser controls available. Use the browser's Home Screen option for standalone launch.

## Operations

See [ADR 0003](docs/adr/0003-game-rooms.md) for the room protocol and [the release runbook](docs/runbooks/releases.md) for verification and recovery. Replacing the single application container ends in-memory rooms. No HerEme release is required for ordinary game updates.
