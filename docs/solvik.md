# Solvik

## Play locally

Run `npm.cmd run local` with Node 24 and installed dependencies. After the build, open [Open world](http://127.0.0.1:8080/fjord-run/playground?mode=worlds). The [Gameportal shelf](http://127.0.0.1:8080/) opens [shared racing](race.md#shared-racing) directly. The controls below apply to the standalone development tool. The local server listens on 127.0.0.1. This work leaves the hosted sites and Android TV wrapper unchanged.

Use Up and Down to preview a route. Left and Right change islands when multiple definitions are installed. Select **Free Roam** or a race, choose one or two players, then confirm **Ready** for each driver. The two seats keep their own equipment and throttle setting. P1 starts on automatic throttle. Choose Manual to wait at the harbour.

| Action | P1 | P2 |
| --- | --- | --- |
| Accelerate | Up | W |
| Steer | Left / Right | A / D |
| Brake, then release and press again for reverse | Down | S |
| Recover | R | F |

OK / Enter pauses. The menu also provides recovery, diagnostics and **Choose route**. The map points north. Each driver's triangle indicates the direction of travel. The arrow above the kart in a race points toward the next gate and shows its distance.

[Free Roam](http://127.0.0.1:8080/fjord-run/playground?world=solvik&mode=roam) starts on Mill Lane. Turn around for the harbour, take Quay Straight east toward the farms or continue inland to Pine Mill. Leaving a road or driving below a nearby bridge does not trigger recovery. Deep water, crossing the island bounds or being immobile under power or overturned for more than 2.5 seconds can return a kart to a clear position near its last safe road. A split driver can keep exploring during a recovery.

Organized races use eight karts. Cross the starting line and pass every gate forward in order. The race clock includes time spent recovering. After finishing, spectate the remaining drivers with the steering keys. The event ends 30 seconds after the last human finishes or when everyone finishes. OK skips the bot grace period.

| Event | Format | Direct mode |
| --- | --- | --- |
| Beacon Loop | 3 laps | `beaconLoop` |
| Orchard Run | 3 laps | `orchardRun` |
| Timber Line | 3 laps | `timberLine` |
| Amber Bend | 2 laps | `amberBend` |
| Snow Crown | 2 laps | `snowCrown` |
| [Sea to Sky](http://127.0.0.1:8080/fjord-run/playground?world=solvik&mode=seaSky) | One way to Summit | `seaSky` |
| Island Tour | 1 lap | `islandTour` |

## Authoring

Use `npm.cmd run worlds:edit` and open [the desktop editor](http://127.0.0.1:8091/). Select the source, choose a road or event, and inspect its profile. Toggle elevation, chunks, scenery or biome handles. Drag a yellow road point or a coral biome center. Regenerate applies an integer seed. A failed validation keeps the last valid definition visible and reports the reason. Export downloads that definition as JSON. The editor cannot write repository files. Replace the corresponding source with the reviewed export, run `npm.cmd run worlds` and restart the local server or use `npm.cmd run local:watch` and refresh after its automatic restart. Restarting the portal ends local rooms.

[Solvik's source](../worlds/solvik.json) is the example for a new country. Add a uniquely named JSON file to the same directory. Add any new display keys to both `server/locales/race.*.json` ICU catalogs. Use existing sprite names or add art in `island-art.js` and placement rules in `worlds/geometry.js`. The engine discovers the generated catalog. Terrain, scenery and building variations use independent sampling so changing tree density leaves the road graph and terrain intact.

- Distances are metres. X points east and Z south. Coast vertices and road controls are `[x,z]`. Junctions use `[x,z,elevation]`. World size is a multiple of the chunk size and the 32 m query grid. Solvik uses 2,048 m, 128 m chunks and 8 m height samples.
- Base height, slope and noise combine with hills `[x,z,height,radiusX,radiusZ]`. A negative height makes a valley. Water entries define ellipses with levels. Overlapping ellipses form the Pinewater channel. Ice is drivable. The sea level is zero.
- Biome centers compete by distance with seeded variation at the boundary. Each sets the terrain color, physical cover, tree palette and density. Authored landmarks use `[type,x,z,height]`.
- Each road has a unique ID, two endpoints, full width, material and control points. A reverse connection is included unless `oneWay` is true. Fractions along the road define bridges, tunnels and material patches. Road grades ease into level junctions. The maximum authored grade is 12.5%. The road artwork is clipped to the triangles used for wheel contact. Bridge decks and collision walls have separate geometry.
- Routes list ordered nodes. Repeat the first node to close a circuit. Open routes require one pass. The line sits 44 m into the first road to leave room for the grid. A point-to-point event ends at its destination. Length is measured along the horizontal centerline. The displayed rise is highest minus lowest elevation. Two independent roaming spawns identify a road, station and lateral offset.
- The build emits ignored `islands.js` and `island-<id>.gz` files under `public/fjord-run/`. Each asset contains a length-prefixed, padded JSON header, column-major float heights, terrain material indices, packed wall vertices and GPU batches. Increment the shared format version for incompatible changes. The browser uses gzip DecompressionStream. The build and the editor share the same generator. The release image contains only prepared public assets and runtime code.

## Checks and measurements

Run `npm.cmd run test:race` for simulation, validation, deterministic mesh reproduction, seam, recovery, cache and origin checks. Run `node --test tests/world-browser.mjs` after generation for the local Chrome journeys. Run `npm.cmd run benchmark:world` for Chrome with SwiftShader. It takes one 20-second sample after four seconds of warmup per workload and reports frame and physics p95, slow frames, chunks, triangles, draws, estimated GPU buffers, textures and upload time.

Press **C** or select Diagnostics to show a rolling one-second sample. Loaded counts cached local chunks. Visible sums the two camera views including distant terrain, so it can exceed the number of unique chunks. Geometry estimates include horizon, current cached meshes, signs, karts and sparks. Texture estimates cover the atlas and sky. These estimates omit CPU memory, browser and GPU driver overhead. Upload time measures JavaScript buffer submission. The offline compiler separately prints generation time and compressed bytes.

### Desktop development sample on 19 December 2026

Chrome 159.0.8154.60, WebGL 2 with SwiftShader at 480 × 270 total. The two race passes use Beacon Loop with automatic throttle and no manual steering. The two roaming drivers start on Mill Lane and Snow Shelf. The sampled peaks below come from the one-second diagnostics. Timing varies with desktop load.

| Workload | Mean FPS | Frame p95 ms | Step p95 ms | Cached / visible | Triangles | Draws | Mesh MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Race, single | 39.9 | 33.4 | 1.3 | 20 / 43 | 17,517 | 36 | 4.04 |
| Race, split | 30.9 | 49.9 | 3.5 | 22 / 120 | 36,597 | 81 | 4.15 |
| Roam, split | 28.1 | 50.0 | 0.6 | 44 / 335 | 57,702 | 71 | 5.31 |

Textures used an estimated 2.5 MiB. Peak sampled upload submission took 0.1, 0.1 and 0.2 ms respectively. The compressed island is about 3 MB on disk and contains about 15.2 MB of uncompressed vertex data in addition to collision and geography.

In a separate full-field simulation all 56 bot entries finished. Timber Line needed three recoveries and Snow Crown needed six. The other five events finished without a recovery. Recheck close traffic at sharp junctions when changing steering or surface grip.

### Free Roam endurance

In a separate run, two automated Free Roam drivers ran for 72,000 physics ticks (20 simulated minutes) across 45 chunks with alternating steering and no rendering. They covered 24.5 km in total with 152 recoveries. After forced garbage collection at 10, 15 and 20 minutes, Node heap use stayed between 9.38 and 9.42 MiB and external allocations held at 44.4 MiB. That run does not measure WebGL memory or predict hardware performance.

### Hardware acceptance

The desktop run falls short of 60 FPS. Chromecast performance is unverified. Record the model, Android WebView version, cold load, sustained frame and step p95 and thermal behavior on physical hardware. Drive in opposite directions, take both cameras to different biomes, spin the views at speed across chunk boundaries, and repeat the harbour to summit trip for 20 minutes. Check memory against the 64-chunk limit, remote pause and recovery, vegetation visibility, tunnel clearance and bridge transitions. Race all seven events with a full field. The editor stays on the development PC.
