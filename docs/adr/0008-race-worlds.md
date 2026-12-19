# 0008. Build Race worlds from independent geography

Accepted on 19 December 2026 for local development.

## Context

The original Fjord course is a closed spline. Its lap projection, runoff walls and fall recovery assume the kart belongs to that circuit. Solvik needs shared, bidirectional roads, open terrain and unrelated camera positions. The existing Rapier and WebGL implementations already handle two local seats and eight chassis.

## Decision

Keep Race on the existing display and WebAssembly policy. Author one definition per island under `worlds/`. A Node 24 build validates the authored graph, derives the terrain and road surfaces, places seeded scenery, and packs geometry for the browser. The world catalog comes from those definitions. No server editor API is required. The development editor runs on a separate loopback origin and exports files.

The selected world owns one continuous Rapier heightfield, a spatial road index, obstacle colliders, bridge decks and one shared texture atlas. Simulation owns the vehicles. Navigation supplies spawn poses, progress, recovery and bot targets. A route chooses directions through existing edges. Timed events add gates, signs and barriers. Free Roam supplies its own recovery state and has no race progression. Inputs from the D-pad, keyboard and pointer use the same session actions and state.

Draw only the surroundings of each active camera. Coarse terrain follows the same full-resolution boundary samples. Keep the compact world source resident and retain at most 64 local GPU chunks across both views. The horizon and distant groves use a shared buffer. Rendering cannot remove collision or change a driver's position.

## Consequences

This trades a fixed download and CPU memory cost per selected island for immediate turns, recovery and split exploration without a stream of network requests. Larger regions may require tile transport and a different collision budget. Revisit that decision using actual device measurements. Keep the original reference, handling tools, Quick race and 200 m sprint as independent workloads. The standalone development tool supports one or two human drivers on one display. [ADR 0009](0009-race-rooms.md) describes how the portal uses the same engine for a shared session.

See [authoring, validation and measurements](../solvik.md).
