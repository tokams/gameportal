# Gameportal interface

## Registering a game

Register the server module and translations, then register the browser controller in `public/app.js`. Large optional modules can use the lazy registry. Export `mount` with `render` and `destroy`. Release timers, input captures, event subscriptions, animation frames and render targets on teardown. Stop transient input on pause or disconnect. The platform mounts only the current match and owns the global menu, history and score actions.

Use `public/ui.js` and `ui.css` for controls, icons, panels, questions, player cards, countdowns, pauses, notifications and results. Pass translated labels. Render names from the validated room projection. Keep game illustrations and special gestures local. The default lobby uses the title and rules from the catalog, plus optional `summaryLine`, `warnings` and `waiting`. Export `summary` for waiting phones. An illustrated lobby can export `presentation` and `lobby` with directional rows, initial focus and cleanup. A phone with setup choices can export `phoneSetup`.

## Settings

Export `settings(view, translate)`. A fixed game returns an empty array. Each field has a unique key, a translated label and a type. Supply typed values and a formatter for translated choices. Help text supplies a tooltip. The game owns valid values, defaults, any localized validation message and the server schema.

| Control | Use |
| --- | --- |
| `switch`, `segments`, `time` | Single choice in a labelled group |
| `number`, `rounds` | Native bounded number and two accessible step buttons |
| `select` | Dropdown with left and right remote control |
| `multiple` | Select available entries individually or in bulk |
| `apply` | Submit the staged form with localized guidance |
| Live `step`, `cycle`, `segments` | Immediate validated configuration of a game, seat, dog or vehicle |

For a staged form, `when(formData)` controls visibility. Preserve alternate mode values across changes. `validate(value)` reports an error before submission. Presence updates preserve unsubmitted values. For `liveSettings`, pass an editable flag, field definitions with stable IDs, current values, command builders and the platform action dispatcher. Live values change when the server acknowledges the action. The server always checks permissions.

## Verification

Run `npm.cmd run check`, `npm.cmd test`, `npm.cmd run test:browser` and `npm.cmd run test:docker`. The browser suite includes `tests/portal-controls.mjs`. It walks the whole shelf with two linked displays, reloads a phone in each lobby, checks guest permissions and room assignment, cancels a removal, then removes a seat during play and checks cleanup. Dedicated game tests cover the D-pad, controls, language changes, reconnect, results and replay. Check physical remotes and four-way rendering on the target Chromecast separately.
