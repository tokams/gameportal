# Race / Wyścigi

Choose Race on [Gameportal](https://gameportal.hereme.no/) or [Dev](https://dev-gameportal.hereme.no/). Keep all displays and controllers on the same site. The game ID and ICU namespace are `race`. English and Polish strings live in `server/locales/race.*.json`. See [local links and controls](../README.md#race--wyścigi) for the separate development tools.

## Open world

See [Solvik](solvik.md) for the local map, seven racing itineraries, Free Roam controls, world editor and desktop measurements. [ADR 0008](adr/0008-race-worlds.md) describes the shared terrain and simulation.

## Shared racing

Use `npm.cmd run local` on Windows and open [Gameportal](http://127.0.0.1:8080/). The server binds to 127.0.0.1. Test TVs in separate browser windows and use a separate browser profile or context for each controller to give it independent storage. Keep the controller windows visible. A physical phone cannot reach the computer through its own loopback address. Hosted sites and the Android TV wrapper require a separate release.

1. Join through the existing invitation or enter the code at [/join](http://127.0.0.1:8080/join). Other displays can pair with **TVs**. Select **Race** from the carousel before or after pairing. Each display can set its location in **TVs → Name this TV**.
2. Move through settings with Up and Down. Left, Right and OK change the focused setting. Open **More** for the world, bot difficulty, collisions, weather and time when available. **Circuit** offers six loops and one to five laps. **Sprint** uses Sea to Sky. **Free Roam** opens the entire island without laps, checkpoints or bots. Rain reduces traction and braking. Disable collisions to pass through other karts while retaining terrain and barrier contacts.
3. Choose up to two drivers on each TV. The first two connected players take the seats initially. The host can open **Players** and select **Spectate** to release a seat before assigning it to someone else. Phones can also give up or claim an available seat. Extra players spectate. Fill with bots brings a race to eight karts. The room holds up to eight human members including spectators.
4. On a phone, choose equipment or accept the defaults and press **Ready**. Changing equipment clears readiness. The browser remembers the build and control preferences locally. The garage displays speed in km/h and relative acceleration, handling and grip ratings. Each TV updates as players customize. Press **Start race** on the host. The grid is locked until the event ends.
5. After the flyover each TV shows the countdown. Drag the steering control or hold a side. Release to center. In Manual hold Gas to accelerate. Brake, release and press again while stopped for reverse. **Recover** returns to a clear lane. The host can press Back to pause and confirm returning to setup, including from Free Roam.
6. Finished drivers can cycle through active karts on their phone. Their local camera follows the target while the other pane continues independently. On a linked deployment with the Gameportal media service, spectators and finishers can speak. Active drivers hear the other rooms on the TV and cannot transmit. Loopback has no authenticated media forwarder.
7. After all human drivers finish, bots have up to 30 seconds to finish. The host can choose **Rematch** with the locked setup, **Next track** to reopen route selection or **Return to lobby** for customization. The room stays connected.

Each hosted site can run one race at a time across all linked TVs. A separate host who sees a busy notice can retry with the same settings after it finishes.

See [ADR 0009](adr/0009-race-rooms.md) for timing and recovery. Run `npm.cmd run test:race` and `node --test tests/race-room-browser.mjs` for the local contract checks.

## Standalone tools on this PC

Run `npm.cmd run local`. Open [the reference](http://127.0.0.1:8080/fjord-run/) directly and press **OK** once it loads. Choose **Quick race** or **200 m sprint**. The same actions are available below the benchmark entries in the playground menu. Direct links open equipment selection. The server listens on this computer alone. For a local TV playtest, display the PC on the TV and use the PC keyboard. The Dev wrapper continues to load the hosted version.

| Action | P1 | P2 |
| --- | --- | --- |
| Initial throttle | Auto | Manual |
| Accelerate | Up | W |
| Steer or cycle spectator target | Left / Right | A / D |
| Brake, release at rest, press again for reverse | Down | S |

Use Up / Down to focus a row and Left / Right to change it. Select one or two players, body, tyres and throttle. Confirm **Ready** with OK / Enter for each seat. Both players may choose the same build. P1 stays yellow and P2 purple. A remote can drive P1 with Auto. P2 needs independent keyboard input. Two players share a horizontal split and one physics world.

Hold gas through the lights for an immediate start. OK / Enter or Escape pauses or resumes. During an event, Up always means gas. Use **Back to menu** to return to the reference menu with the current language and width. The event keeps equipment for a rematch on this page. It always uses B and leaves saved playground edits alone.

### [Quick race](http://127.0.0.1:8080/fjord-run/playground?mode=quick)

Six or seven bots fill the eight-kart grid. The race clock starts at Go. Crossing the line from the grid starts the first timed lap. Pass the five arches in order each lap and cross forwards three times to finish. The map and position show progress. Falling below the track or staying stuck under power returns the kart to a clear lane near the last valid checkpoint. The clock continues.

Your finish time and place stay visible while you watch another active kart. Cycle with your own steering keys. The other player keeps racing. Once all local seats finish, the remaining bots have 30 seconds. Press OK to skip them. Unfinished karts are listed as DNF in progress order. **Rematch** keeps both setups and resets the grid. **Change kart** returns to the selector.

### [200 m sprint](http://127.0.0.1:8080/fjord-run/playground?mode=sprint)

Stay on the asphalt. The boards mark each 50 m. Reaction and total elapsed time start at Go. Acceleration splits start at first throttle. A held launch or Auto gives zero reaction time. The game interpolates splits and finish time within each physics tick. Unreached splits stay blank. The quicker reaction and 0–60 are mint, the quicker finish gold. Both karts share the road. A finisher brakes in the runoff while the other player keeps driving. Leaving the strip gives a DNF. Press **R** during a run for a fresh countdown or use **Retry** from pause or results. **Swap builds** exchanges only the two equipment sets and starts again.

## Measured builds

Rapier 0.21.0 at 60 Hz on Windows, stock B, full throttle, dry flat asphalt. The steady speed is the average of the final five seconds of a 60-second run on a 2 km plane. The other columns come from separate standing starts on the sprint strip, with zero reaction time. A 200 m run alone cannot establish top speed.

| Body | Tyres | Steady km/h | 0–60 s | 0–90 s | 200 m s | At 200 m km/h |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Sprint | Grip | 97.00 | 3.379 | 5.494 | 10.196 | 96.95 |
| Sprint | Standard | 98.00 | 3.379 | 5.474 | 10.160 | 97.92 |
| Sprint | Speed | 99.00 | 3.379 | 5.459 | 10.127 | 98.88 |
| Classic | Grip | 99.00 | 3.541 | 5.660 | 10.246 | 98.87 |
| **Classic** | **Standard** | **100.00** | **3.541** | **5.647** | **10.215** | **99.82** |
| Classic | Speed | 101.00 | 3.541 | 5.636 | 10.186 | 100.75 |
| Arrow | Grip | 101.00 | 3.719 | 5.857 | 10.318 | 100.73 |
| Arrow | Standard | 102.00 | 3.719 | 5.847 | 10.291 | 101.64 |
| Arrow | Speed | 103.00 | 3.719 | 5.839 | 10.265 | 102.53 |

Classic / Standard reached 20.81 km/h at one second. The HUD first rounded to 100 at about 169 m. Braking from 100 to below 0.05 m/s took 33.6 m on the level plane. Sprint and Arrow change launch force by +4% and −4% respectively, fading between 60 and 80 km/h. Grip and Speed change lateral grip by +3% and −3% on both axles. Sprint / Grip led Arrow / Speed at 200 m. Arrow / Speed overtook it on the longer plane.

## Try the same corner

Open [the playground](http://127.0.0.1:8080/fjord-run/playground). Stock presets start with the original 1,550 N launch. Stronger midrange pull leads to a balance between thrust and resistance at 100 km/h on a long dry straight. The practice bend comes sooner. Slopes and impacts can push the kart faster. Grass, added drag or a weaker engine can reduce speed. A saved 2,500 N tune from the earlier local version still uses that value and can exceed 100. Press **B** in solo or choose **Restore preset** for stock values.

1. Open **Physics playground**. B is the initial baseline. On subsequent visits check for a saved tune. Selecting a preset restores its built-in values. Use B, A, C, then try your two favorites in reverse order.
2. Let the kart run straight past the three yellow brake marks into the grass. Hold Down until stopped. Release, press Down again to reverse, then turn back onto the road. The remote can steer with automatic throttle. Use the keyboard to steer while braking or reversing.
3. Retry with Up or R. Take the right bend, catch the slower kart and try an offset bump. The cyan strip reduces grip. The angled wall is on the right. The striped ramp is on the left with a bypass on the right. Observe the landing. Compare entry, mid-corner corrections and power on exit separately.
4. OK pauses the world. **Preset** changes only rear lateral grip across the three stock setups. A uses 1.15×, B 1.00× and C 0.80×. Press OK there to retry. **Telemetry** adds steering, lateral speed, yaw rate and loaded wheels. The four squares show asphalt in mint, grass in gold, slick in blue and unloaded wheels in gray.
5. A changed tune rebuilds the world on resume or restart. The grid, camera heading, controls, wheel state, effects and timer restart together. Use **Retry corner** after switching to split for a side-by-side start. **Start from rest** uses the stationary grid. Releasing keys, losing focus or leaving the page clears driving input.

The playground stores one explicit save under `gameportal.race.tune` with schema, engine version, baseline and bounded values. The panel shows the default and signed difference for the selected field. OK on a field resets it. **Restore preset** preserves the previous save until you choose **Save tune**. A missing, invalid or incompatible save cannot modify a stock preset. If the browser denies storage, edits last for this page only.

## Simulation and measurement

- `local-race.js` handles equipment confirmation, lights, pause, seat inputs, follow targets and rematches. `events.js` owns race bots, circuit standings and independent sprint splits. Both use the same bounded 60 Hz accumulator as the playground. The sprint has no lap projection, bots or checkpoint recovery.
- `equipment.js` defines build values and wheel geometry shared by the mesh and contact model. Loaded wheels turn with signed rolling velocity at each contact, with a short launch response and limited spin on loss of traction. They coast in flight. The shader rotates around each hub before applying steering and suspension. Both views read interpolated angles. Rendering cannot drive the solver.
- `paving.js` bakes dry seams, clustered grass and slick reflections into the existing atlas. The grass starts at the outside of the painted kerb, 6.55 m from centre. On practice asphalt the cyan kerb and broken highlights mark the low-grip strip. The same road sections supply the static mesh and physics surfaces.

- `race.js` owns the original driving model, input, fixed-step accumulator and paired comparison. `playground.js` owns the tuning session. `main.js` switches documents and handles lifecycle, graphics and engine errors. The reference loads without the physics modules.
- `road.js` builds the static surface from the same sampled fjord circuit used to draw the asphalt. The playground widens the runoff and adds practice objects. Ordered forward gates validate progress in a bounded volume. Falling three metres below the course restores the last safe checkpoint with the road's heading and grade. Ordinary slides and missed turns stay in play.
- `vehicle.js` owns Rapier bodies and queries. Four suspension rays ignore karts and walls. Per-wheel forces use contact velocity, spring load, compression or rebound damping and the contacted material. Only the rounded chassis handles impacts. The vehicle origin lies on the road at rest, +Y points up and the nose points down −Z. Ground forces stop in flight.
- `simulation.js` supplies driver or automatic inputs to one world at 60 Hz. Each view reads the same interpolated poses, steering, suspension and damped camera heading. Automatic drivers steer toward a look-ahead target. Projection onto the route estimates progress without constraining the body. `scene.js` shares the pixel art and one WebGL drawing buffer. `hud.js` uses a separate 640 × 360 layer.
- Each timed workload starts from the same eight grid slots for both camera counts. The physics benchmark always uses stock B. Each pass has 4 seconds of warmup and 30 seconds of full callback intervals. FPS is count divided by elapsed seconds. The report also gives p95 interval, percentage over 40 ms, p95 step duration and simulation milliseconds discarded above the 250 ms catch-up cap. Step and discarded-time pairs are single then split. Interrupting discards both rows.

Run `npm.cmd run test:race` for speed, contacts, grip, collisions, landing, progress, recovery, deterministic replay and asset access. Run `npm.cmd run test:browser` for the portal and real desktop comparisons in sequence. A desktop SwiftShader run or accelerated simulation cannot establish TV frame rate, remote feel or thermal stability. Record those on the physical device using the [release checklist](runbooks/releases.md#fjord-run-on-dev).

## Local checks on 19 December 2026

The first practice bend still uses the 16 m/s approach. Starting from the line at 60, 80 and 100 km/h, immediate full braking stopped the kart at 12.9, 22.0 and 32.4 m along the course. With those same entry speeds at the second mark (18 m), coasting with full right input reached grass near 33, 40 and 49 m respectively. These are scripted checks. The three bars and right-turn signs still need a sight-distance check from the couch.

All eight bots completed three laps in 103.16–109.17 seconds with no recovery. An accelerated Chrome run drove both local seats with scripted directional inputs alongside six bots. Both finished and the spectator views, grace period and results rendered in Polish. The two extreme sprint builds recorded the same times to three decimals after exchanging lanes.

Windows Chrome with SwiftShader, WebGL 2, eight karts at **480 × 270 total**. Each row covers a 30-second sample after four seconds of warmup. The baseline used local revision `5758c24`. The desktop was also used for development. All rows had a p95 frame interval of 33.4 ms and discarded zero simulation time.

Each cell lists baseline, first event build and repeat on `a42f08d`, in that order. The physics comparison ran slower in both new samples, particularly in split view. These desktop runs do not isolate the cause. Repeat the same workload on the Chromecast before judging TV performance.

| Workload | View | Mean FPS | Over 40 ms | p95 step ms |
| --- | --- | ---: | ---: | ---: |
| Reference | Single | 44.3 / 43.4 / 44.4 | 0.1% / 0.1% / 0.2% | 0.10 / 0.10 / 0.10 |
| Reference | Split | 40.1 / 39.9 / 39.5 | 0.4% / 0.3% / 0.4% | 0.10 / 0.10 / 0.10 |
| Rapier 0.21.0 | Single | 43.9 / 41.6 / 40.4 | 0.0% / 0.1% / 0.3% | 1.40 / 2.00 / 3.20 |
| Rapier 0.21.0 | Split | 41.1 / 38.4 / 36.3 | 0.4% / 0.7% / 1.1% | 1.20 / 1.70 / 2.20 |

## Desktop comparison on 18 December 2026 before the speed increase

Windows, Chrome 159.0.8154.60, SwiftShader, WebGL 2. Both workloads used eight karts at 480 × 270 total. Each cell lists the first run and the repeat in that order. Times are milliseconds. Both runs used the same simulation and renderer settings. The desktop was also in use for development during the repeat.

| Workload | View | Mean FPS | p95 interval | Over 40 ms | p95 step | Dropped |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Reference | Single | 43.1 / 44.2 | 33.4 / 33.4 | 0.1% / 0.1% | 0.10 / 0.10 | 0 / 0 |
| Reference | Split | 40.0 / 39.4 | 33.4 / 33.4 | 0.3% / 0.8% | 0.10 / 0.10 | 0 / 0 |
| Rapier 0.21.0 | Single | 43.7 / 37.9 | 33.4 / 33.4 | 0.2% / 1.0% | 1.00 / 3.60 | 0 / 0 |
| Rapier 0.21.0 | Split | 40.1 / 35.4 | 33.4 / 33.4 | 0.5% / 1.1% | 0.90 / 2.30 | 0 / 0 |

The physics steps took longer than the path updates. The first pair gave similar frame rates. The repeat showed a slower physics workload. These two samples do not establish the cause or predict sustained TV performance. Separately, all eight karts stayed active for 72,000 simulated ticks in Node. That check omitted drawing. The owner's earlier observation of about 60 FPS on Chromecast concerns the original path simulation only. New WebView results, heat, remote handling and the preferred tune remain open.
