# Gameportal interface

## Registering a game

Register the server module and translations, then register the browser controller in `public/app.js`. Large optional modules can use the lazy registry. Export `mount` with `render` and `destroy`. Release timers, input captures, event subscriptions, animation frames and render targets on teardown. Stop transient input on pause or disconnect. The platform mounts only the current match and owns the global menu, history and score actions.

Use `public/ui.js` and `ui.css` for controls, icons, panels, questions, player cards, countdowns, pauses, notifications and results. Pass translated labels. Render names from the validated room projection. Keep game illustrations and special gestures local. Export `summary` for waiting phones or `phoneSetup` for a live garage or picker.

## Lobby camera

The opening and the connected room use the same landscape markup from `public/portal-host.js`. The central 1672 × 941 crop of the 5376 × 2256 composition matches the original shelf. Android and TV browsers and displays reporting at most 4 GiB of memory load the 2560 × 1074 WebP. Other displays load the 4096 × 1719 version. Only one size loads per page. The center of the ring is the camera origin. The only moving background is `.landscape`, with the live portal inside it. One reversible transform takes that point from (800, 587) to (1368, 462) or (232, 462) at 66.1% scale. Reduced motion places it directly. The header, avatar paths and settings remain in TV coordinates.

Animate position and scale with transforms. A delayed fade makes its controls available on the opacity transition start. Keep animated previews paused until the camera settles. Race sets `deferPreview` to start building its miniature after the move. Reduced motion and interrupted transitions must leave navigation usable.

## Settings

Export `lobby(view, translate)`. Supply a localized description, optional mode tabs, up to four rows, optional extra rows, rules, a blocking reason and a preview goal and tip. Rows have a stable key and ID, localized label, current typed value and optional formatter. Counts have bounds or server-supplied direction flags. Choices enumerate legal values. Fixed rows have no buttons. More opens extra rows in a focused overlay.

Return a configure command builder for incremental game or seat commands. For complete settings export `buildApply`. The shared queue permits one outstanding apply and coalesces later edits. A roster-only view cannot confirm a revision. Rejection, lost transport and game changes clear speculative edits. Only server `canStart` authorizes launch. A picker draft intersects the currently playable list, flags changes and sends one nonempty ordered selection on Apply.

Supply `art` for simple illustrated previews or export `preview(root, refresh)` with update, draw and optional destroy. A missing illustration uses the cover. The shared frame loop pauses behind dialogs and hidden documents and renders a still for reduced motion. Keep simulation and match input out of setup. Role-capable games export `seat` to describe their roster status and command. The server checks roles, roster and match identity.

## Phone entry

`intent.js` runs before platform initialization. `phone.js` mounts `entry.js` on stable video and form elements. `scanner.js` tries QR-capable BarcodeDetector and lazily loads the pinned same-origin jsQR package when needed. The session handles fragment resolution and manual codes. Keep the two paths mutually exclusive. Never log invitations, decoded frames or credentials.

The phone starts each camera session at 1×. Offer 1×, 2×, 3× and 4× while scanning, including when a code is wrong or ambiguous. The scanner serializes changes with detection and discards results from an earlier selection. Use the current track’s reported zoom relative to its starting value. Apply any remaining magnification equally to the preview and the square sampled by both decoders. When the track exposes no zoom, the entire adjustment is a local crop. Keep the framing guide fixed and manual entry available at every level.

Focusing the six-digit field keeps the same live track in a compact preview above the form. Suspend detection and hide zoom controls until blur or keyboard dismissal restores the full view. Neither action may request a new stream. Stop the stream on submission, page hide or disposal. Denial replaces the camera with a small static portal and leaves the code field and explicit retry available.

## Verification

Run `npm.cmd run check`, `npm.cmd test`, `npm.cmd run test:browser` and `npm.cmd run test:docker`. The browser suite includes `tests/portal-controls.mjs`. It walks the whole shelf with two linked displays, reloads a phone in each lobby, checks guest permissions and room assignment, cancels a removal, then removes a seat during play and checks cleanup. Dedicated game tests cover the D-pad, controls, language changes, reconnect, results and replay. Check physical remotes and four-way rendering on the target Chromecast separately.
