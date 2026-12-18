# 0005. Launch the hosted display from Android TV

Accepted 2026-12-18. The [display and room rules](0004-display-sessions.md) stay on the website. The [Android TV project](../../wrapper/README.md) builds independently under `wrapper/` and has its own signing identity and release cycle. The web image, gateway and release operator have no APK delivery role.

One landscape activity gives remote input to a fullscreen WebView. It loads the configured HTTPS address once on creation and keeps a surviving page through Home. Back follows WebView history and finishes at the first entry. The website owns focus targets, games, connections and session recovery. There is no native bridge, DOM inspection, script injection or bundled site.

The build and runtime share an HTTPS URL parser. Top-level navigation must match the parsed host and effective port. Request interception also checks form submissions because [WebView skips the navigation callback for POST](https://developer.android.com/reference/android/webkit/WebViewClient#shouldOverrideUrlLoading(android.webkit.WebView,%20android.webkit.WebResourceRequest)). WebView manages subresources, sockets, cookies, cache and certificate validation. The activity has no external intent or popup handler.

A main-document network or HTTP failure, a renderer exit or a 30-second wait for a visible document discards the affected WebView and focuses a native Retry button. Retry opens the original address in a fresh WebView. Once a document is visible, resource and application failures belong to the site.

The app uses platform Java APIs and Android SDK tools directly. A Windows PowerShell entry point runs the build in a pinned Linux JDK container. Generated installers and SDK downloads stay out of Git. Android upgrades require the original application ID, the same private signing key and an increased version code.

## Dev rendering experiment (2026-12-18)

Use the same WebView with a build-time start URL pointing directly to [Fjord Run](../runbooks/releases.md#fjord-run-on-dev). This isolates rendering cost from hosted room, input and audio traffic. The configured dev or loopback origin enables a separate static directory at `/fjord-run/`. It loads on the first demo request under the portal content policy. The same image returns 404 for these resources on production. The relay checks top-level scripts on both origins, so verify the nested demo separately on dev.

In `public/fjord-run/`, the simulation and comparison in `race.js` use the same sampled circuit as the map and scene. The WebGL renderer shares one drawing buffer across cameras. The HUD uses a separate fixed-size canvas. Hiding the document discards a partial measurement. Loss of WebGL stops rendering and offers a fresh page load. Device results determine whether to tune rendering or proceed to a phone latency trial.
