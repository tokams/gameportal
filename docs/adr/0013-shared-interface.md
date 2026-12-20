# 0013. One interface and player menu for all rooms

Accepted 20 December 2026. Extends [display sessions](0004-display-sessions.md) and [multi-room sessions](0007-multi-room.md).

## Decision

Gameportal owns TV navigation, language, linked displays, players, voice, confirmations, notices and lifecycle. Use the Tower Drop palette, title and body fonts, raised buttons and focus treatment through the shared stylesheet. Tower Drop reads its HUD palette from the same CSS properties. Keep artwork, world simulation, animation, HUD layout, phone gestures and scoring in each game. A game may import the shared layer or its own modules. It may never import a sibling game.

The TV keeps one mounted shelf, header, invitation, keyed player list, settings area and preview mount. A game supplies a descriptor for the shared renderer and can supply a drawing lifecycle. Changing the selection moves the existing world only after a room view confirms the change. Navigation and same-document history stay with the platform.

The TV camera pans and zooms a single landscape. Anchor the invitation to the painted portal so the mountains, steps and ring move at the same scale. Keep the header and controls in screen coordinates. Mirroring changes the destination without reflecting the artwork or QR. Use a smaller texture on TV hardware and keep layout and preview rendering out of the animation loop.

The host sends immediate settings through apply or the game’s existing configure commands. Serialize complete apply payloads against the room revision. A pending projection can show an intended value but cannot authorize Start. Only the multi-selection picker has an unsubmitted draft. Keep role changes in Players and TV names in TVs. The portal side and audio are display preferences.

The room projects one player list and a host-only preview of which removals would end the current match. A confirmation captures the targeted seat, roster revision and current match ID if any. The server checks the requesting host, phase, room revision, match and roster before revoking the seat. A changed connection invalidates a stale confirmation. After a removal, the match's pure continuation check decides whether the room calls its departure hook or returns everyone to setup. Games that require a fixed roster return to setup. Replacement devices requesting an offline player's seat remain an explicit game capability.

## Consequences

A new game inherits the controls when registered with the portal. Guest TVs can view the players but cannot remove them. A removed phone cannot resume that seat. A game switch tears down its view and controls. The same match token and roster revision checks apply to linked TVs. Ship all clients, styles, catalogs and server commands together. See [components and tests](../interface.md).
