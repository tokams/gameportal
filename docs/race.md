# Race / Wyścigi

Use [the local links and controls](../README.md#race--wyścigi-on-dev-and-loopback) or [the existing Dev wrapper](runbooks/releases.md#fjord-run-on-dev) after a dev release. The game ID and ICU namespace are `race`. The original path and circuit name are independent of the display title. English and Polish strings live in `server/locales/race.*.json`.

## Try the same corner

Run `npm.cmd run local` and open [the playground](http://127.0.0.1:8080/fjord-run/playground) on the same PC. The three stock presets use 2,500 N of engine force and reach **100 km/h** on the opening straight. The engine limits thrust at that speed. Slopes and impacts can still push the kart faster. Grass, added drag or a weaker engine can reduce the achievable speed. Saved setups keep their original engine force. Press **B** in solo or choose **Restore preset** for the new stock values.

1. Open **Physics playground**. B is the initial baseline. On subsequent visits check for a saved tune. Selecting a preset restores its built-in values. Use B, A, C, then try your two favorites in reverse order.
2. Let the kart run straight past the two yellow brake marks into the grass. Hold Down until stopped. Release, press Down again to reverse, then turn back onto the road. The remote can steer with automatic throttle. Use the keyboard to steer while braking or reversing.
3. Retry with Up or R. Take the right bend, catch the slower kart and try an offset bump. The cyan strip reduces grip. The angled wall is on the right. The striped ramp is on the left with a bypass on the right. Observe the landing. Compare entry, mid-corner corrections and power on exit separately.
4. OK pauses the world. **Preset** changes only rear lateral grip across the three stock setups. A uses 1.15×, B 1.00× and C 0.80×. Press OK there to retry. **Telemetry** adds steering, lateral speed, yaw rate and loaded wheels. The four squares show asphalt in mint, grass in gold, slick in blue and unloaded wheels in gray.
5. A changed tune rebuilds the world on resume or restart. The grid, camera heading, controls, wheel state, effects and timer restart together. Use **Retry corner** after switching to split for a side-by-side start. **Start from rest** uses the stationary grid. Releasing keys, losing focus or leaving the page clears driving input.

The playground stores one explicit save under `gameportal.race.tune` with schema, engine version, baseline and bounded values. The panel shows the default and signed difference for the selected field. OK on a field resets it. **Restore preset** preserves the previous save until you choose **Save tune**. A missing, invalid or incompatible save cannot modify a stock preset. If the browser denies storage, edits last for this page only.

## Simulation and measurement

- `race.js` owns the original driving model, input, fixed-step accumulator and paired comparison. `playground.js` owns the tuning session. `main.js` switches documents and handles lifecycle, graphics and engine errors. The reference loads without the physics modules.
- `road.js` builds the static surface from the same sampled fjord circuit used to draw the asphalt. The playground widens the runoff and adds practice objects. Ordered forward gates validate progress in a bounded volume. Falling three metres below the course restores the last safe checkpoint with the road's heading and grade. Ordinary slides and missed turns stay in play.
- `vehicle.js` owns Rapier bodies and queries. Four suspension rays ignore karts and walls. Per-wheel forces use contact velocity, spring load, compression or rebound damping and the contacted material. Only the rounded chassis handles impacts. The vehicle origin lies on the road at rest, +Y points up and the nose points down −Z. Ground forces stop in flight.
- `simulation.js` supplies driver or automatic inputs to one world at 60 Hz. Each view reads the same interpolated poses, steering, suspension and damped camera heading. Automatic drivers steer toward a look-ahead target. Projection onto the route estimates progress without constraining the body. `scene.js` shares the pixel art and one WebGL drawing buffer. `hud.js` uses a separate 640 × 360 layer.
- Each timed workload starts from the same eight grid slots for both camera counts. The physics benchmark always uses stock B. Each pass has 4 seconds of warmup and 30 seconds of full callback intervals. FPS is count divided by elapsed seconds. The report also gives p95 interval, percentage over 40 ms, p95 step duration and simulation milliseconds discarded above the 250 ms catch-up cap. Step and discarded-time pairs are single then split. Interrupting discards both rows.

Run `npm.cmd run test:race` for speed, contacts, grip, collisions, landing, progress, recovery, deterministic replay and asset access. Run `npm.cmd run test:browser` for the portal and real desktop comparisons in sequence. A desktop SwiftShader run or accelerated simulation cannot establish TV frame rate, remote feel or thermal stability. Record those on the physical device using the [release checklist](runbooks/releases.md#fjord-run-on-dev).

## Desktop comparison on 18 December 2026 before the speed increase

Windows, Chrome 159.0.8154.60, SwiftShader, WebGL 2. Both workloads used eight karts at 480 × 270 total. Each cell lists the first run and the repeat in that order. Times are milliseconds. Both runs used the same simulation and renderer settings. The desktop was also in use for development during the repeat.

| Workload | View | Mean FPS | p95 interval | Over 40 ms | p95 step | Dropped |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Reference | Single | 43.1 / 44.2 | 33.4 / 33.4 | 0.1% / 0.1% | 0.10 / 0.10 | 0 / 0 |
| Reference | Split | 40.0 / 39.4 | 33.4 / 33.4 | 0.3% / 0.8% | 0.10 / 0.10 | 0 / 0 |
| Rapier 0.21.0 | Single | 43.7 / 37.9 | 33.4 / 33.4 | 0.2% / 1.0% | 1.00 / 3.60 | 0 / 0 |
| Rapier 0.21.0 | Split | 40.1 / 35.4 | 33.4 / 33.4 | 0.5% / 1.1% | 0.90 / 2.30 | 0 / 0 |

The physics steps took longer than the path updates. The first pair gave similar frame rates. The repeat showed a slower physics workload. These two samples do not establish the cause or predict sustained TV performance. Separately, all eight karts stayed active for 72,000 simulated ticks in Node. That check omitted drawing. The owner's earlier observation of about 60 FPS on Chromecast concerns the original path simulation only. New WebView results, heat, remote handling and the preferred tune remain open.
