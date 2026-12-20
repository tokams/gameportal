# 0013. One interface and player menu for all rooms

Accepted 20 December 2026. Extends [display sessions](0004-display-sessions.md) and [multi-room sessions](0007-multi-room.md).

## Decision

Gameportal owns TV navigation, language, linked displays, players, voice, confirmations, notices and lifecycle. Use the Tower Drop palette, title and body fonts, raised buttons and focus treatment through the shared stylesheet. Tower Drop reads its HUD palette from the same CSS properties. Keep artwork, world simulation, animation, HUD layout, phone gestures and scoring in each game. A game may import the shared layer or its own modules. It may never import a sibling game.

The default lobby renders the game cover, rules, summary, settings and start action. A game can supply a scene with custom layout and still use the same controls, readiness and commands. The renderer supports both staged settings (one apply action) and live lobby choices (one configure command per change). The server validates changes and distributes the resulting state. Only unsubmitted form edits stay local.

The room projects one player list and a host-only preview of which removals would end the current match. A confirmation captures the targeted seat, roster revision and current match ID if any. The server checks the requesting host, phase, room revision, match and roster before revoking the seat. A changed connection invalidates a stale confirmation. After a removal, the match's pure continuation check decides whether the room calls its departure hook or returns everyone to setup. Games that require a fixed roster return to setup. Replacement devices requesting an offline player's seat remain an explicit game capability.

## Consequences

A new game inherits the controls when registered with the portal. Guest TVs can view the players but cannot remove them. A removed phone cannot resume that seat. A game switch tears down its view and controls. The same match token and roster revision checks apply to linked TVs. Ship all clients, styles, catalogs and server commands together. See [components and tests](../interface.md).
