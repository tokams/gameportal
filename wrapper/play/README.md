# Gameportal on Google Play

This handoff is for manual publication. The game runs on Android TV and connects to [Gameportal](https://gameportal.hereme.no/). Phones use a browser. The package is `no.hereme.gameportal.tv`. The app targets Android 36 and requires Android 8.0 or later.

## Before submitting for review

1. Set the public support email, publisher identity, price and countries in [Play Console](https://play.google.com/console/). Confirm the contact details before making them public. See [Google’s app setup guide](https://support.google.com/googleplay/android-developer/answer/9859152).
2. **Release and verify the hosted privacy policy before entering the URL.** Open `https://gameportal.hereme.no/privacy` signed out and check the English and Polish pages. Confirm worldwide access, the contact address and the seven-day retention period for server error logs and privacy emails. On Android TV, open **Settings → Privacy policy**, scroll with Up and Down, then use Back. Once verified, enter the URL above in Play Console. The existing APK and AAB load the hosted change. See [Google’s User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en).
3. Complete App content and [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) for the actual service, including the hosted WebView. Review player names, session and device identifiers, drawings, typed answers, network logs, retention and the optional phone voice connection. The TV package itself requests Internet access only. That permission alone cannot establish what the service collects. Confirm audience, content rating and ads declarations. Review the optional adult prompt pack in Draw & Guess, which requires every player to opt in, and the linked-room communication features.
4. **Decide on Play App Signing before the first upload.** The APK and uploaded bundle are signed locally with the existing Gameportal release certificate. If Play installs must upgrade copies installed directly, use the existing app signing key through Google's secure import flow. Check the Play **app signing certificate** against the existing APK. Matching only the upload certificate is insufficient. Keep the keystore and password private. See [Android app signing](https://developer.android.com/studio/publish/app-signing).
5. Test the Play-generated installer on Android TV before rollout. Check launcher artwork, the game row, cold launch, remote focus, Home, Back, offline Retry, QR scanning and updating a previous installation. Check your account’s [testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465) before choosing the production track.

## Upload map

| Play Console field | File in the release ZIP |
| --- | --- |
| Android App Bundle | `Gameportal.aab` |
| English (United States) copy and release notes | `en-US.txt` |
| Polish copy and release notes | `pl-PL.txt` |
| App icon | `icon.png` (512 × 512) |
| Android TV banner | `tv-banner.png` (1280 × 720) |
| Feature graphic | `feature-graphic.png` (1024 × 500) |
| Android TV screenshots | Files in `en-US/` or `pl-PL/` (1920 × 1080) |

Use the text below each heading in its matching field. The screenshots show real local games played with test nicknames in desktop Chrome at TV resolution. They show the same hosted interface used by the WebView. Check them against the installed app before publishing. No room link or invitation code appears in the images.

Choose Game, add the Android TV release type, opt in to Android TV distribution, and check the [TV quality guidelines](https://developer.android.com/docs/quality-guidelines/tv-app-quality), [listing asset rules](https://support.google.com/googleplay/android-developer/answer/9866151) and [TV submission steps](https://developer.android.com/training/tv/publishing/distribute). Upload the AAB contained in the ZIP. The separate APK is for direct installation.

## Suggested reviewer instructions

Open Gameportal on Android TV with internet access. No account or password is needed. Use the directional pad, Select and Back. Allow the invitation to form, then scan it with a phone or open https://gameportal.hereme.no/join and enter the six digits shown on the TV. Pick a nickname and a free character, then join. Each player needs their own phone browser. The room code is generated for the current session.

For a one-player check, select Race on the TV, choose a kart and tap Ready on the phone. Start the race on the TV. For a two-player check, join a second phone, select Draw & Guess and press Start. Accept the prompt on the artist’s phone, draw a picture, and guess from the second phone. Voice and linked TVs are optional. To finish, leave the current game, return to the shelf and use Settings to end the session.
