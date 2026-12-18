# Arcane QR generator

Run these commands from the extracted `Arcane-Kit` directory. The renderer writes one 768 × 768 RGB PNG per call. It runs locally with Node.js and the included files. No package installation is needed. Tested with Node 24.

## Deployment guidance

The developer selects the Arcane strength in the release configuration. The proposed first deployment passes 0.85 explicitly. The tool’s default of 1 reproduces the original reference. Timing belongs to the [display design](../Joining-UX.md) and does not change the QR data.

For **Settings → Show plain QR code**, supply the same current player URL and the `plain` style, with no opacity argument. Show the whole image at full contrast with its white border. Neither the TV host nor a player chooses the Arcane strength.

## Make a comparison set

Use the same invitation for every sample. The public [join page](https://gameportal.hereme.no/join) works as the test target. For an existing room, substitute its actual player invitation in the first line. Keep host and resume credentials out of the image.

### PowerShell

```powershell
$url = 'https://gameportal.hereme.no/join'
$url | node QR/portal.cjs arcane arcane-000.png 0
$url | node QR/portal.cjs arcane arcane-0425.png 0.425
$url | node QR/portal.cjs arcane arcane-070.png 0.70
$url | node QR/portal.cjs arcane arcane-085.png 0.85
$url | node QR/portal.cjs arcane arcane-100.png 1
$url | node QR/portal.cjs plain plain.png
```

### Bash

```sh
url='https://gameportal.hereme.no/join'
printf '%s' "$url" | node QR/portal.cjs arcane arcane-000.png 0
printf '%s' "$url" | node QR/portal.cjs arcane arcane-0425.png 0.425
printf '%s' "$url" | node QR/portal.cjs arcane arcane-070.png 0.70
printf '%s' "$url" | node QR/portal.cjs arcane arcane-085.png 0.85
printf '%s' "$url" | node QR/portal.cjs arcane arcane-100.png 1
printf '%s' "$url" | node QR/portal.cjs plain plain.png
```

Existing output files with matching names are overwritten. The supplied PNGs in [Scan-samples](../Scan-samples/) remain separate.

## Use from Node

```js
const { render } = require('./QR/portal.cjs')
const url = 'https://gameportal.hereme.no/join'
const original = render(url)
const subtle = render(url, 'arcane', 0.70)
const plain = render(url, 'plain')
```

`render(url, style = 'arcane', opacity = 1)` returns a PNG Buffer. The accepted target is exactly `https://gameportal.hereme.no/join` with an optional `#token`. Tokens may contain 1–64 ASCII letters, digits, underscores or hyphens. The generator encodes the link as supplied. Room creation and invitation validity are outside its scope.

| Style | Output |
| --- | --- |
| `arcane` | Violet and blue spiral with three functional corner seals. Accepts opacity from 0 to 1. |
| `plain` | Larger black-on-white code with a clear four-module margin. |
| `control` | Black-on-white code at the same scale as Arcane. |
| `mist`, `glacier` | Higher-contrast comparison styles with square finders. |

Opacity changes the strength of the QR art within the opaque PNG. For each 8-bit sRGB channel, the result is `round((1 − opacity) × swirl + opacity × Arcane)`. Zero produces a clean spiral without any invitation data. One reproduces the approved artwork for the same URL. Other styles use full strength.

The [100% sample](../Scan-samples/100.png) is the exact image recognized by the iPhone 17 Pro. Lower levels are experimental. Compare them one at a time on the same display at a fixed size and distance. Check the actual destination on the phone. Repeat with the room's real link, since changing its length can change the density of the pattern.

## Regression checks

```sh
node --test QR/test.cjs
```

These checks use the provided sample files to cover the original artwork, zero-opacity independence from the URL, intermediate channel values, monochrome codes, margins, and input validation. Keep `assets/plate.gz`, `package.json`, and `vendor/` beside `portal.cjs`. Encoder credits and terms are in [NOTICE](vendor/NOTICE) and [LICENSE](vendor/LICENSE).
