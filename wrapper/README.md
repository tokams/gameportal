# Gameportal for Android TV

The TV tile opens the hosted display in a fullscreen landscape WebView. This folder builds on its own. The APK contains launcher artwork and a native Retry screen. Games, controllers and room state stay on the website.

## Build on Windows

Use Windows PowerShell 5.1, curl.exe and Docker Desktop running Linux containers on x64. The first build downloads the pinned Temurin JDK image and Google's Android 36 platform and build tools. Review the [Android SDK terms](https://developer.android.com/studio/terms) before use. The script checks the SDK archives against SHA-256 digests and caches them in `build\sdk`. Compilation and signing run with container networking disabled.

Run these commands from this folder. Set `TV_START_URL` to the live display page. Use a single-quoted value to preserve special characters in PowerShell. The build requires an absolute HTTPS URL without credentials and keeps its path, query and fragment. The address is embedded in the APK, so keep secrets out of it.

```powershell
$env:TV_START_URL = 'https://gameportal.hereme.no/'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -Action Test
```

Test runs the URL and origin cases, compiles the app, packages it and checks the TV launcher, permission and touchscreen declarations. It needs no signing key and leaves the last release untouched.

### Sign a release

For an entirely new signing identity only, run the following once. **Skip this step if a release key already exists.** NewKey refuses to replace an existing signing directory.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -Action NewKey
```

Build using the existing key and the URL set above.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -Action Release -VersionCode 1
```

On success, the script checks the APK signature and alignment, replaces `dist\Gameportal.apk` and prints its SHA-256 and signing certificate fingerprint. Only distribute the APK after a successful build. A failed build can leave the previous release in place.

For an upgrade, use the same key and application ID `no.hereme.gameportal.tv` with a higher `-VersionCode`. Compare the signing certificate SHA-256 with the previous release. Website changes need no new installer. Rebuild to change the start address or native behavior.

### Back up the key

The signing directory is `$env:USERPROFILE\.gameportal-tv`, outside the checkout. It holds a PKCS#12 keystore named `release.p12` with alias `gameportal-tv` and a random password protected by [Windows DPAPI](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.security/convertfrom-securestring?view=powershell-5.1) in `release.pass`. The release build reads the directory through a read-only mount and sends the password over standard input.

Back up the keystore securely and save its password separately in a password manager. The protected file alone is tied to the Windows account and machine. To retrieve the password on the original account, use a private PowerShell window without screen sharing or transcription. This command displays the secret.

```powershell
$secret = Get-Content -LiteralPath "$env:USERPROFILE\.gameportal-tv\release.pass" | ConvertTo-SecureString
[PSCredential]::new('gameportal-tv', $secret).GetNetworkCredential().Password
```

On a replacement machine, restore the original keystore to the same folder under your profile and run the following once to protect the saved password for that account. Confirm the certificate fingerprint before distributing any update.

```powershell
Read-Host 'Original keystore password' -AsSecureString | ConvertFrom-SecureString |
    Set-Content -Encoding ASCII -LiteralPath "$env:USERPROFILE\.gameportal-tv\release.pass"
```

## Install through Downloader

1. When ready to distribute, put only the verified APK at a short direct HTTPS link. Serve the file as `application/vnd.android.package-archive`. Check that downloading it returns the same SHA-256. The build does not upload anything.
2. On Chromecast with Google TV, enter that installer link in Downloader by AFTVnews and open the download.
3. If needed, open **Settings → System → About → Android TV OS build** and press Select seven times. Allow Downloader to **Install unknown apps**, confirm installation, then revoke the permission.
4. Launch **Gameportal** from the apps row. Use an up-to-date Android System WebView on Android TV 8.0 or newer.

## Device checks

- From a cold start, verify fullscreen display, focus on a site control, directional input and Select. Press Home and reopen the tile while the activity survives. The same page should remain. Navigate within the site and verify Back follows web history, then exits.
- Start offline, reconnect and press Select on **Retry**. On a controlled HTTPS test page, also try a main-document 404, an invalid certificate, a failed image and a failed API request. Only the document failures should replace the page.
- Test a same-origin link, a different port, an external link, a form POST to another origin, an app intent and a popup. Only the same-origin navigation should open in the TV window.
- After an ordinary visible website release, exit and reopen with the original APK. Check the change appears after normal cache revalidation.
- Install a higher version over the first using Downloader. Verify Android offers an update and the tile still opens without uninstalling.
