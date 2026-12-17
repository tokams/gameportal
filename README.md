# Gameportal

Open [Gameportal](https://gameportal.hereme.no/) on the shared screen. Select the English or Polish flag. Friends can join before you choose a game. Each player scans the QR code or uses [Join game](https://gameportal.hereme.no/join) and enters the six digits. Pick a nickname and a free character. Tap the portrait to change it while waiting. A newcomer entering the code during play can wait for the lobby if there is space. Joining still requires a free seat when the form opens.

Choose **Draw & Guess** for 2–8 people. The default is four turns with family prompts and no letter hints. Settings let the host choose 1–24 turns, hints, category, difficulty and an optional adult pack. The adult pack requires each player to opt in privately. This is self-declaration. A decline restores family play.

Only the artist sees the offered prompt. Choose **Another word** or **Accept word**. Drawing starts after three seconds. Guessers submit with **Guess** or Enter. With hints enabled, the last letter submits automatically. The first correct guess within 90 seconds earns one point for each of the artist and guesser. Spelling and Polish accents matter.

Tap the line on your phone to type. Without hints the guess grows from the center. With hints each letter fills one slot. The typing controls stay near the top of the screen when the keyboard opens. In **Settings**, use − and + or type a round count, tap the options and choose **Apply**.

**Exit game** on the shared screen pauses everyone until the host chooses **Keep playing** or confirms the return to the same lobby. **Games** returns to the catalog. Both keep the group and code. **Reset code** replaces just the invitation. **End session** disconnects everyone.

The shared screen shuffles the nine M4A tracks at 25% volume. Every song plays once before the next shuffle. If the browser blocks autoplay, click or press a key on the display to start. The speaker button pauses and resumes music and remembers mute on that browser. Controller phones stay silent.

There is no idle timeout while the display stays connected. If the display disconnects it has 60 seconds to return. A server restart ends sessions. Draw & Guess pauses if the artist disconnects or fewer than two players are online. Reopen the original phone tab to recover the same seat. A missing guesser can rejoin throughout an active match. After 60 seconds waiting for a required player the group returns to the lobby.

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

To record the browser checks, set `PREVIEW` to an existing directory for screenshots. For an authorized post-release rehearsal, set `GAMEPORTAL_LIVE=yes` only for `node --test tests/browser.mjs`. The live test creates temporary sessions on the public site. The default suite uses loopback.

## Layout

- `server/main.ts` serves the public files, validated catalogs, readiness and the origin-checked WebSocket endpoint.
- `server/room.ts` owns display sessions, invitations, seats, locale, settings, consent and game transitions.
- `server/module.ts` defines the game boundary. `server/registry.ts` registers released games.
- `server/locales` contains paired ICU messages. `games/draw-and-guess/server/words` stays outside the public directory.
- `public/session.js` handles reconnection, `platform.js` presents the shared UI and `draw.js` presents the match. The drawing controller uses the original single-pointer capture and opaque white canvas.
- `public/music.js` owns display playback. `server/music.ts` lists and streams M4As from `public/music/`. These files will be downloadable by visitors when deployed.

## Operations

See [ADR 0004](docs/adr/0004-display-sessions.md) and the [release runbook](docs/runbooks/releases.md). One Node process holds the sessions in memory. The existing HerEme gateway needs no changes.
