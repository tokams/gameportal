# Build a fullscreen Android TV wrapper for Gameportal

## Goal

Install Gameportal on Chromecast with Google TV using Downloader by AFTVnews. Selecting the Gameportal tile opens the hosted TV page directly. The same APK should continue working when the website changes.

## Scope

Use one Android activity containing a fullscreen WebView. The website owns every screen, game, QR code, animation, connection and session. Keep the existing website and backend unchanged. The wrapper must work without knowing which page or game is active.

## Requirements

- **Start URL.** Read one developer-supplied build setting, `TV_START_URL`, containing the canonical HTTPS address of the TV page. Preserve its path, query and fragment. Reject missing or invalid values at build time. Keep the URL out of the user interface.
- **TV launcher.** Supply a Gameportal icon and banner, declare `MAIN` and `LEANBACK_LAUNCHER`, mark touchscreen as optional and request internet access. Open in landscape with no address bar, browser controls or intermediate menu.
- **Web content.** Enable JavaScript and DOM storage. Retain normal first-party cookies and cache behavior. Load the page once on cold start. When returning from Home, keep the existing page if the activity survived. Avoid forced reloads on resume.
- **Remote.** Give the WebView focus and pass through directional and Select input. Back steps through WebView history and exits at the first entry. The website controls which elements are focusable and how they respond.
- **Navigation.** Keep top-level navigation within the configured HTTPS origin. Compare parsed scheme, host and effective port. Block external app launches and pop-ups. Leave normal asset, API and WebSocket requests to WebView. Never bypass certificate errors.
- **Recovery.** If the main page fails to load, show a short error with a focused **Retry** button that reopens the start URL. A failed image or API request must leave the page visible.

Do not inspect the DOM, inject scripts, expose a native JavaScript bridge, bundle the website or implement game-specific controls. Keep Google Play submission manual. The build prepares the signed bundle and never uploads files or implements its own updater.

## Delivery and installation

Produce a signed release APK, `Gameportal.apk`, and a signed Android App Bundle, `Gameportal.aab`, with the same application ID, version, URL, artwork and compiled code. Document the build command, URL setting, signing procedure and output path. Keep the signing key and credentials outside version control. Use the [Google Play checklist](play/README.md) for a store release.

1. Make the APK available at a short, direct HTTPS download link. This link serves the installer. `TV_START_URL` serves the live webpage.
2. On the Chromecast, enter the download link in Downloader by AFTVnews and open the APK.
3. If the permission is hidden, go to **Settings → System → About → Android TV OS build** and press Select seven times. Allow Downloader to **Install unknown apps**, confirm installation and revoke that permission afterward.

## Acceptance criteria

- [ ] Install through Downloader and launch from the TV apps row using only the remote.
- [ ] The configured webpage fills the screen. Test directional input and Select on a focusable control, then verify Back and Home behavior.
- [ ] Start offline, reconnect and press Retry. The page opens without restarting the app.
- [ ] Deploy a visible website change and confirm it appears on a fresh load after normal cache revalidation, with the original APK installed.
- [ ] Install a second build over the first using the same application ID and signing key with a higher `versionCode`. No uninstall is required.
