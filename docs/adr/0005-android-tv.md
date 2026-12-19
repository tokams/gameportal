# 0005. Launch the hosted display from Android TV

Accepted 2026-12-18. The [display and room rules](0004-display-sessions.md) stay on the website. The [Android TV project](../../wrapper/README.md) builds independently under `wrapper/` and has its own signing identity and release cycle. The APK stays outside the web image and the shared gateway configuration.

## Temporary TV downloads (2026-12-19)

The same web image can serve one approved installer per configured origin at `/gameportal.apk`. Dev uses the separate Dev package and Production uses the release package. Pin the SHA-256 of each verified, signed file in `server/installer.ts`. Publishing is a separate operator action after web verification. The operator streams the APK over authenticated SSH into the matching web container's memory-backed filesystem. There is no HTTP upload or general file server. Neither APK nor signing material travels through Git.

The download expires 24 hours after publication. Repeating the command during that period fails. Requests check the deadline before serving bytes and the server removes expired files within a minute. Replacing or restarting the container can end the window early. Verify the live download again after any interruption. A new publication needs a separate operator decision.

One landscape activity gives remote input to a fullscreen WebView. It loads the configured HTTPS address once on creation and keeps a surviving page through Home. Back follows WebView history and finishes at the first entry. The website owns focus targets, games, connections and session recovery. There is no native bridge, DOM inspection, script injection or bundled site.

The build and runtime share an HTTPS URL parser. Top-level navigation must match the parsed host and effective port. Request interception also checks form submissions because [WebView skips the navigation callback for POST](https://developer.android.com/reference/android/webkit/WebViewClient#shouldOverrideUrlLoading(android.webkit.WebView,%20android.webkit.WebResourceRequest)). WebView manages subresources, sockets, cookies, cache and certificate validation. The activity has no external intent or popup handler.

A main-document network or HTTP failure, a renderer exit or a 30-second wait for a visible document discards the affected WebView and focuses a native Retry button. Retry opens the original address in a fresh WebView. Once a document is visible, resource and application failures belong to the site.

The app uses platform Java APIs and Android SDK tools directly. A Windows PowerShell entry point runs the build in a pinned Linux JDK container. Generated installers and SDK downloads stay out of Git. Android upgrades require the original application ID, the same private signing key and an increased version code.

## Android TV release artwork and Google Play (2026-12-19)

Build the direct APK and Google Play AAB together from a single manifest, version, linked resource set and DEX. Use pinned bundletool in the same offline JDK container. Sign the local artifacts with the existing key, validate the bundle and verify a universal APK generated from it. Preserve the signing identity when configuring Play App Signing for upgrades. Publishing and Play Console declarations stay with the owner.

The launcher and banner use a fixed frame of the hosted opening without room or invitation data. Generate it offline from the shared web artwork. The Android project can build independently using its checked-in PNG resources. Store listing text and the release checklist live in [wrapper/play](../../wrapper/play/README.md).

### Hosted privacy policy

The web service renders `/privacy` and `/privacy/pl` as public HTML at startup using the same article and paired catalog entries as the TV. Reading either URL needs no JavaScript, room, login or device storage. The TV Settings link opens the article inside the existing navigation history so reading it cannot disconnect the host and expire the room. Only the public document offers a mail link. The WebView displays the address as text. Phones link to the public document from the join flow.

## Dev rendering experiment (2026-12-18)

[ADR 0009](0009-race-rooms.md) supersedes the shelf and asset restrictions below for the shared game. Both wrappers can launch Race from the root in an existing room. The standalone documents and browser physics engine remain limited to Dev and loopback.

For short handling trials, `local.mjs` starts the same portal on IPv4 loopback. With `npm.cmd run local:watch`, Node watches the game, server and web sources so edits invalidate the in-memory assets on restart. A browser refresh loads the new version. The installed WebView stays on its configured HTTPS origin.

Keep the original WebView entry at [`/fjord-run/`](../runbooks/releases.md#fjord-run-on-dev). A root-start Dev wrapper can also open Race / Wyścigi from the empty, unlinked host shelf. Leaving a shared room for a standalone experiment would disconnect its display. The server projects eligibility from current membership and supplies the preview title only on dev and loopback. The demo has no room registration, phone, music or voice traffic. Back follows the existing WebView history. No installer or signing change is needed.

Only the two optional test documents at `/fjord-run/playground` and `/fjord-run/physics` permit same-origin scripts with `'wasm-unsafe-eval'`. They load the pinned Rapier compatibility module with embedded WebAssembly on demand. The reference and portal keep their original policy. Serve the package entry, license and paired messages at explicit paths. All demo resources return 404 on production. The relay checks top-level scripts, so verify the nested resources separately on dev.

Keep the path simulation as a control. Evaluate one replaceable Rapier adapter with contact forces per wheel so ground material, lateral grip and drag can vary independently. Both drivers and all cameras share one fixed-step world, one drawing buffer and a separate fixed-size HUD. Hiding a document discards a partial measurement. Graphics loss offers a fresh load and engine failure leaves a route to the reference. See [Race](../race.md) for the experiment and remaining hardware checks. Handling and the eventual multiplayer simulation remain open.

The playground document also accepts `mode=quick` and `mode=sprint`. Each local event owns its seats, equipment, active drivers, timing and finish order. The circuit and straight share the vehicle model and clock. Only the circuit uses ordered gates, recovery and racing bots. Spectating changes the camera target while control stays with the original seat. Test presets, saved edits and the automatic comparison retain their own input policies. This adds no network session, wrapper permission or installer.
