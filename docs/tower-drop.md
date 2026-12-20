# Tower Drop / Wieża

Run `npm.cmd run local` and open the [shelf](http://127.0.0.1:8080/). Choose the crane cover. Join from two to eight separate controller tabs at [/join](http://127.0.0.1:8080/join). Use the TV remote to choose the rules and start. Each player watches the TV and taps **Drop** once when their load approaches the center stripe. Back on the host pauses for an exit decision.

The [shared settings renderer](interface.md) supplies the variant, block mode, rounds and height controls. The host uses the same Players menu as in the other games. The lobby preview in `public/tower/preview.js` draws the winch, stripe and narrowing floors with the game sprites. The match canvas paints the scene and game art. Native lobby and result controls remain accessible to the remote.

## Rules

- Classic keeps each piece whole. In Breakaway the incoming width is limited by the current roof. Unsupported edges separate on the first valid contact. The retained part keeps its rotation and moves under gravity. A core narrower than 30 cm crumbles. Debris is purely visual.
- Identical uses cabins. Mixed gives everyone the same shape each round, starting with cabins and drawing girders, crates and stepped houses from shuffled bags. A house has a narrower upper floor. Only the top supports a placement.
- Four rounds are the default. Choose three to eight. An optional goal starts at 2 m per player and stops at the smaller of 32 m and the shortest attainable perfect stack. Only a settled placement can reach the goal, with a 1 cm solver tolerance.
- Each player gets ten seconds. The middle 6% of the marked roof earns 100. Outside that stripe the award falls linearly to zero at either edge. A miss or timeout costs 25. Knocking down previous floors instead costs 50 for the first and 25 for each additional loss, capped at 150.
- With a height limit, compare points per attempt before rounding. Otherwise compare totals. Fewer lost floors break ties. Remaining ties share the win. Scores stay with the original builder after a collapse.

## Simulation and rendering

The shared geometry in `public/tower/geometry.js` defines the dimensions and a 4.8 s swing with 4.5 m amplitude, 6.5 m cable and 1.4 m gap. The load retains 30% of horizontal velocity. A centered cabin on a level pad releases near 1.065 or 3.465 seconds. The server estimates one-way latency from the lowest of five recent WebSocket round trips, capped at 120 ms. Timeout waits for the same upper bound. Clients cannot supply a release timestamp or pose.

The server freezes the marked roof during aim. The Rapier adapter projects motion onto X/Y after each 60 Hz step, keeping rotation about Z. Classic friction is 0.8 and Breakaway friction is 0.96. Both use restitution 0.03. Once the stack is quiet for 30 ticks or six seconds elapse, trace settled supports from the pad without the new load. Apply exactly one result and hold it for 1.2 s. The camera reframes during the latter half of the hold.

`public/tower/scene.js` draws the supplied valley, winch and editable sprites on a 480 × 270 grid. The scene uses 24 source pixels per metre at 7/8 scale. HUD text uses Titan One and Nunito at 4×, with the actual Ludeks from the portal atlas. The phone canvas uses a 144 × 296 composition at 3×. Native buttons receive remote, touch and keyboard input. The portal supplies voice controls for linked rooms. Only TVs play effects, subject to mute and speech. Reduced motion removes optional particles and offcut animation.

## Local verification

Run `npm.cmd run check`, `node --test tests/tower-drop.test.ts tests/tower-*.test.mjs` and `node --test tests/tower-browser.mjs`. Set `PREVIEW` to a local directory to capture TV and phone screens. The browser rehearsal uses loopback with desktop Chrome and touch emulation. Keep live codes, invitations and credentials out of captures.

Check a physical TV remote and touch devices separately. Verify display pacing, a timed release from both directions, pause and recovery, an eight-player roster, a linked guest reconnect during fracture, live voice, audio mute, a tall stack, shared results and a clean replay. Record the device and browser versions, cold load, memory and frame times before release. See [ADR 0011](adr/0011-tower-drop.md).
