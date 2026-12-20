# Snout Scouts / Psi trop

Choose the game from the shelf. Each of 2–8 players joins through the TV they watch. Link screens before starting. The first four seats per TV can play. Other seats can watch or join a different screen. In setup the host opens **Players** or **Dog selection** to release or allocate a pane. The preview shows phone choices and readiness. Every phone can pick **Kaziu**, **Dobi** or **Fredziu**, including the same dog as another player. Use the seat number and color to find your view. Tap Ready after the host finishes setup.

## Hunt

Push the left stick up or down to move forward or backward. Push farther to run. Turn with the same stick, including while standing still. The camera follows the dog and tilts gently toward low toys, jumps and reachable surfaces. Use your right thumb for Jump, Nudge or Grab, and Sniff. A short step up can be essential. In the kitchen, jump onto the stool and then the counter. Aim at a cover and nudge it aside. Grab appears only when your current item is exposed, close enough and in view. Sniff gives a temperature every three seconds, plus a room clue after 25 seconds on one toy. In Pack hunt, bark to call teammates. Controller settings include turn speed and a one-second hold to get unstuck.

- Pack hunt defaults to three minutes. Everyone finishes their own list. A finished dog can still help reveal items. Results group missing items by player.
- Free-for-all defaults to untimed. Finish first or lead on finds at timeout. Same-tick finishes and equal leading scores share the win. Zero finds awards no winner.
- Choose one, two or three targets and no timer or two, three or five minutes. Lists end with a covered object. Longer lists add a raised object and then an initial floor search. Replay keeps the group and deals anew.
- On loopback only, focus the phone page and use WASD, arrows, Space, E, Q, B and hold R.

The shared player menu distinguishes active dogs from spectators when warning about an interrupted match. Removing an active dog returns the room to setup. A spectator can leave without interrupting the hunt.

## Art and performance

The source proposal stays outside the release. To rebake, run `node tools/snout.mjs <proposal-folder> <Kaziu-glb> <Dobi-glb> <Fredziu-glb>` with the three source files in photo order. Then run `node tools/snout-icons.mjs`. Keep the generated files under public/snout. The shelf uses a 536 × 288 crop of the supplied cover. The Sunpatch JSON and body-local colliders live under games/snout-scouts/houses/sunpatch. Changes to the layout require a matching model and revision.

| Character | Source triangles | Near | Far |
| --- | ---: | ---: | ---: |
| Kaziu | 4,578 | 864 | 360 |
| Dobi | 4,398 | 864 | 360 |
| Fredziu | 11,170 | 864 | 348 |

A stock Race kart has 885 triangles. The static house uses 1,132 triangles across six room batches. A pixel atlas stores floor patterns, wall art, furniture relief and lighting. The renderer switches dog detail at 2.6 m for three or four local cameras and 3.5 m otherwise. It limits vertical field of view to 50° and horizontal field of view to 76°. The shared buffer starts at 768 pixels wide and steps down to 640 then 480 under sustained load. The HUD remains at display resolution.

The server smooths drive and turn at 60 Hz. It computes camera pitch from the house and current props before testing grabs and nudges. The TV animates the rig once per dog from interpolated travel. Alternating stance and swing, jumps, the landing compression and nose motion are visual only. Reduced motion disables the nose offset.

## Checks

Run `npm.cmd run check`, `npm.cmd test`, `npm.cmd run test:race`, `npm.cmd run test:browser` and `npm.cmd run test:docker`. For focused checks run `node --test tests/snout.test.ts tests/snout-physics.mjs tests/snout-browser.mjs`. The browser test uses desktop Chrome. The physics tests start each route at an authored approach and exercise jumps, occlusion and pickups in the production simulation.

Physical Chromecast acceptance remains open. Record the model, WebView, display resolution and frame intervals over 15 minutes at one, two and four local views. Repeat with eight dogs on linked TVs and moving props, compare all dogs together and split between rooms, and measure warm p95, worst stalls, thermal drift, controller latency and voice. Target p95 at or below 40 ms. Check first draw, narrow-view jumps, repeated selections, exit, network loss and rematch. See [ADR 0012](adr/0012-snout-scouts.md).
