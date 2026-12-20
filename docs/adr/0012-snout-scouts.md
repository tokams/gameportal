# 0012. Snout Scouts shares one house across displays

Accepted 20 December 2026. Extends [shared Race rooms](0009-race-rooms.md).

## Decision

Keep invitations, identity, locale, voice grants, navigation, expiry and match tokens in the portal. A game may export a phoneSetup hook alongside its TV lobby. Both are projections of the same GameLobby. Stable member slots define pane order, each local TV has four playable seats and dog choices are independent of identity. A linked room uses one authoritative worker for every player.

The server deals every slot and keeps future assignments private. A 60 Hz Rapier simulation owns the clock, transforms, recovery, visibility tests and wins. Commands are sequenced and scheduled on future ticks. A bounded batch can process 15 ticks. Every display acknowledges its first successful draw and house revision. Display snapshots and transient frames include complete poses, so a lost frame does not require replay. Controllers receive their current objective and interaction state. Voice stays available during the hunt.

The 128 MiB deployments share one worker allowance between Race and Snout Scouts until actual worker exit. Tower Drop runs in the main process and keeps its previous policy. A busy room retains its lobby. Loading has a 45-second bound, worker replies have a 10-second bound and disconnected participants have the portal's 60-second window. Freeze the clock during that wait and clear input before resuming. A permanent active departure reopens setup.

The relay image compiles the TypeScript entry points and rewrites their imports during the build. Run the emitted JavaScript with V8's size and memory-saving options to reserve memory for Rapier when other rooms are joining. Local development keeps the existing source entry points. Race reads the binary island into one buffer whose views remain owned by the simulation.

The web service inventories public files at startup. It caches files up to 32 KiB and sends larger files from the immutable image using one reusable 32 KiB buffer per response. This avoids retaining the house, world meshes, audio effects, fonts and engine bundles for the lifetime of a worker. Advance the file cursor only after each socket write completes. Keep the allowlists and content types unchanged.

A single signed drive and turn command replaces independent movement and camera input. The same fixed clock smooths speed, turn rate and vertical aim. Record actual motion after collision resolution. Once per display frame, use the interpolated travel distance and vertical velocity to pose the four legs, body, head, ears and tail. The animated bones and first-person nose never write to Rapier.

## Consequences

The TV lazy-loads Three.js and baked assets on the same origin. There is one WebGL 2 context and at most four scissored cameras. A joint palette transforms each animated dog in a single body draw. Doorway culling, detail level, field of view and pixel resolution are presentation choices and cannot affect collision shapes. The browser needs WebGL 2 and gzip DecompressionStream support. No additional browser WebAssembly permission is required. See [Snout Scouts](../snout-scouts.md) for measurements and verification.
