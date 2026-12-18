# 0005. Launch the hosted display from Android TV

Accepted 2026-12-18. The [display and room rules](0004-display-sessions.md) stay on the website. The [Android TV project](../../wrapper/README.md) builds independently under `wrapper/` and has its own signing identity and release cycle. The web image, gateway and release operator have no APK delivery role.

One landscape activity gives remote input to a fullscreen WebView. It loads the configured HTTPS address once on creation and keeps a surviving page through Home. Back follows WebView history and finishes at the first entry. The website owns focus targets, games, connections and session recovery. There is no native bridge, DOM inspection, script injection or bundled site.

The build and runtime share an HTTPS URL parser. Top-level navigation must match the parsed host and effective port. Request interception also checks form submissions because [WebView skips the navigation callback for POST](https://developer.android.com/reference/android/webkit/WebViewClient#shouldOverrideUrlLoading(android.webkit.WebView,%20android.webkit.WebResourceRequest)). WebView manages subresources, sockets, cookies, cache and certificate validation. The activity has no external intent or popup handler.

A main-document network or HTTP failure, a renderer exit or a 30-second wait for a visible document discards the affected WebView and focuses a native Retry button. Retry opens the original address in a fresh WebView. Once a document is visible, resource and application failures belong to the site.

The app uses platform Java APIs and Android SDK tools directly. A Windows PowerShell entry point runs the build in a pinned Linux JDK container. Generated installers and SDK downloads stay out of Git. Android upgrades require the original application ID, the same private signing key and an increased version code.
