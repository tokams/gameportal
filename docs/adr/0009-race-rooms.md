# 0009. Race shares the Gameportal room and one simulation

Accepted on 19 December 2026 for production, Dev and local development. Updates [ADR 0005](0005-android-tv.md).

## Context

A player belongs to one physical TV. A group may have multiple TVs in different locations and the displays can run at different frame rates. Separate simulations would let contact resolution, checkpoints and finishing order diverge. Solvik already has an engine shared between browser tools and Node tests.

## Decision

Register Race alongside the other games on both sites and loopback. The same origin policy enables the game catalog, shared client assets and display frame stream together. Production serves only the shared game's modules, style and compiled world assets under `/fjord-run/`. The standalone documents, browser Rapier module and WebAssembly permission remain limited to Dev and loopback.

Keep the original room, member identities, invitation, host privileges, voice routes and match tokens. The optional game lobby interface synchronizes membership and accepts role-checked configuration actions. Server state determines valid choices, driving seats, readiness and the starting grid. Browser storage holds only personal defaults. Starting locks edits. Rematch creates a fresh match from the retained grid configuration.

Use the [compiled world](0008-race-worlds.md) and the same Rapier adapter in a Node worker per active race. The room drives a fixed 60 Hz clock with a bounded batch and one outstanding request. The worker owns collisions, checkpoint order, bots and results. Display frames are transient. A room snapshot includes the latest frame for a joining display, while phones receive lifecycle changes and send inputs. One TV renders at most two cameras from the same frame. The garage and roster rasterize the gameplay mesh without creating additional WebGL contexts.

Each display acknowledges the current match after rendering the grid. The server sets one start time three seconds ahead after simulation startup, the introduction and all acknowledgements. The existing exit confirmation pauses the clock. The voice service removes active driver uplinks while retaining remote room playback. A finish restores permission for that individual and changes only the corresponding camera.

## Recovery and costs

- A missing input heartbeat brakes that vehicle after 650 ms. A lost controller clears its input on disconnect. A paused match drops held input. A fresh connection must supply live input again.
- A worker fault or a ten-second stall returns the group to setup with a visible error. Loading times out after 45 seconds. The room keeps its existing 60-second reconnection window. Expiration of the host closes the room.
- Each hosted site runs with a 128 MiB memory limit and 0.5 CPU. During the image build the island compiler writes a private collision asset alongside the public island graphics. The Node image initializes Rapier and steps an empty world before the portal loads. This fills V8’s process-wide WebAssembly cache while memory is available. The image disables optimizing WebAssembly tiering and limits the young generation. Test cold startup again when changing the pinned Node image or Rapier.
- At the relay memory limit the server admits one active race across all rooms. Linked TVs in that race share its worker. A separate group keeps its settings and can retry after the previous worker exits. [ADR 0012](0012-snout-scouts.md) shares this allowance with Snout Scouts. Other games continue to use the existing room limits.
- Workers stop at results, on exit and on server shutdown. Server CPU, worker memory and outbound frame traffic scale with concurrent races and attached displays. Measure those costs and real-device performance before a hosted rollout. The loopback launcher keeps the server stable while rooms are active. File watching is opt-in because notifications can restart the process and erase in-memory rooms.
- The original direct browser tools remain independent. Their WebAssembly policy stays scoped to the physics pages. The portal uses WebGL and receives authoritative poses.

See [controls and tests](../race.md#shared-racing).
