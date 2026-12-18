# Gameportal releases

Install relay-platform beside this checkout. The Windows adapter invokes its PowerShell 5.1 operator over OpenSSH. Review the committed tree first. Only the named local branch is bundled. Uncommitted files are excluded. Run the Docker release rehearsal in relay-platform with `tests/rehearse.ps1`. To release an existing main merge to both sites, fast-forward local dev to main before the dev build. The relay requires the exact same commit for promotion, including any merge commit.

~~~powershell
git switch dev
npm.cmd ci
npm.cmd run check
npm.cmd test
npm.cmd run test:browser
npm.cmd run test:docker
.\deploy\deploy-online.ps1 -Environment Dev -Action Deploy -Plan
.\deploy\deploy-online.ps1 -Environment Dev -Action Deploy -Apply
.\deploy\deploy-online.ps1 -Environment Dev -Action Verify -Apply
$env:GAMEPORTAL_LIVE='dev'
try { node.exe --test tests/browser.mjs tests/navigation-browser.mjs tests/rush-browser.mjs } finally { Remove-Item Env:GAMEPORTAL_LIVE }
~~~

Stop on failure. Test https://dev-gameportal.hereme.no and record the verified revision. Only after explicit production acceptance, fast-forward main to that SHA and compare it to the live dev status.

~~~powershell
git switch main
git merge --ff-only dev
git rev-parse HEAD
.\deploy\deploy-online.ps1 -Environment Production -Action Promote -Plan
.\deploy\deploy-online.ps1 -Environment Production -Action Promote -Apply
.\deploy\deploy-online.ps1 -Environment Production -Action Verify -Apply
~~~

## Routine application updates

Schedule around active matches since a restart ends them. The server must return the committed catalog, script and CSS hashes and the same revision over HTTPS and WSS. Retained static images are verified against their original HTTP-only file records. On the public origin, open the home display and verify the QR and six digits before selecting a game. Join two phones, change the host language, select Draw & Guess, test both roles and return to Games. Check the same players and code remain, then end the test session. Confirm the JavaScript hashes and paired catalog checks. Leave the gateway untouched.

For Category Rush, select one round in each language. Confirm a rejected answer stays on its phone, only the first accepted answer scores, and timeout reveals an example. Check shared standings on a guest TV and host-only replay controls. Verify the room code survives a return to Games.

For the controller smoke test, rescan the QR in the joined tab and check the same seat returns. Check nickname, code and both guess modes with the native keyboard open and closed. During play, verify the invitation disappears and enter the previously recorded digits on another phone. Verify it waits without seeing a prompt. Lock the artist's phone and check the same artist resumes with the board intact. Cancel **Exit game** once and verify the timer was frozen. Then confirm the exit and check the waiting phone sees the join form. Select **Games** to check the catalog.

For the Arcane trial, set the four build values together in `public/arcane.js`. The starting opacity is 0.85, with a 1000 ms delay, a 4000 ms fade and 3000 ms rim lighting. Use the gear menu to confirm the plain invitation works during the fade. Try the enlarged portal, switch to plain and press Back twice. Reset the code and verify the retired link fails. Fill the room and check that both the digits and scan artwork disappear. Free a seat to check the settled image returns.

Use the same TV, camera, distance and brightness for each comparison. Record the build, size, distance, misses and correct destinations within two seconds out of ten attempts. Start with 100%, then 85%, 70% and plain. Compare compact and enlarged at the same distance. Compare 2, 4 and 6 second fades separately. Repeat with live invitations on two different phones. Aim for nine correct recognitions in ten attempts. Screenshot decoding only checks the rendered pixels.

Select **Don’t Press It!** with two players, complete a repair, disconnect and restore a phone, finish the other repair, then replay. Verify a third player on the shelf disables the two-person game.

For releases with background music, check that `/music.json` lists only recordings intended for public download. Verify a range request for the start of a listed M4A returns 206 and `audio/mp4`. Test the speaker button on the display, check the song continues into a match, and confirm controller phones make no music requests.

## Directional navigation checks

Run `node.exe --test tests/navigation-browser.mjs` on loopback and again with `GAMEPORTAL_LIVE=dev` after verification. The Chrome journeys use keyboard input and browser Back, including the TV keypad. The other browser suites exercise mouse and phone touch. Run the live voice checks below for media transport.

Record **browser evidence** with the site, web SHA, languages, test results and failures. Keep a separate **physical TV record** with the same web SHA, APK hash and version, start URL, Chromecast model, Android and WebView versions, remote, date, results and remaining gaps. Use a wrapper built for `https://dev-gameportal.hereme.no/`. Check the installed tile and URL before starting. Do not count a Chrome result as physical acceptance.

1. Cold start without a pointer. Check the mint ring before pressing a key. Hold a direction, then hold Select. Confirm movement repeats and activation happens once. Switch language and follow the [display controls](../../README.md#display-controls) in English and Polish.
2. Open the enlarged QR and then plain QR. Back twice must return to Join. The gear shortcut returns directly to the gear. Scroll a long roster. Join and leave with phones, fill the last seat and check focus after an action disappears. Disconnect and reconnect the display, then use Home and reopen the app.
3. From the shelf press Up for TVs. Check the order Voice (when linked), TVs, Players, Settings. Open TVs and press Right for 1. Link by D-pad alone, then by number keys. Hold a number and Select. Check one submission on digit eight and focus returning to TVs on both displays. Back from a visible invitation must cancel it. Try host removal and guest departure with confirmation. Verify both panels remain reachable in play and scores, with Back returning to their own buttons.
4. Change Draw & Guess settings. Complete and replay all three games. In each match press Back to request exit, Back to cancel, then explicitly confirm exit and return to the shelf. Verify a guest cannot trigger these host actions. At the root, Back should leave the app.
5. Cold start offline to reach native Retry. Restore connectivity and press Select once. Verify a fresh page and web focus. Follow the [wrapper device checks](../../wrapper/README.md#device-checks) for native load failures.

## Fjord Run on dev

1. After dev Verify, run the following from the repository root. The Chrome test exercises both cameras and the real 68-second comparison using desktop software rendering. The loopback suite also checks WebGL 1, unavailable graphics and recovery from context loss.

   ```powershell
   $env:GAMEPORTAL_LIVE = 'dev'
   try { node.exe --test tests/fjord-browser.mjs } finally { Remove-Item Env:GAMEPORTAL_LIVE }
   ```

2. On Windows, open [the demo](https://dev-gameportal.hereme.no/fjord-run/). For a Chromecast with Google TV, set the wrapper start URL before building. A tile built for the site root continues to open the shelf. This command validates the wrapper without signing or replacing an installer.

   ```powershell
   $env:TV_START_URL = 'https://dev-gameportal.hereme.no/fjord-run/'
   try { powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\wrapper\Build.ps1 -Action Test }
   finally { Remove-Item Env:TV_START_URL }
   ```

   To launch on hardware, use that same `TV_START_URL` for the [signed wrapper build](../../wrapper/README.md#sign-a-release), [install it](../../wrapper/README.md#install-through-downloader) on the test device and open its tile. The stock release command writes `wrapper/dist/Gameportal.apk` and uses the production package ID. Use a separate output location and a test device without the production installation to preserve both. A website deployment alone leaves installed start URLs unchanged.

3. Press **OK** twice at 480 × 270. Each pass resets the eight karts, warms up for four seconds and samples animation callback intervals for 30 seconds. Split halves the height per camera. Test **OK** to cancel and restart, and Home to interrupt a pass. For a graphics failure, check the message and select **Retry**. Back at the start URL exits the wrapper.
4. Record model, Android, WebView and WebGL versions, revision, resolution and both result rows before leaving the report. Compare average FPS, p95 interval in ms and percentage above 40 ms. These measure browser callbacks only. Use **Resolution** with Left or Right to try 320 × 180 or 640 × 360. Repeat at the initial setting after 15–20 minutes of automatic split driving. Record stutter, black frames, restarts and context loss.
5. The proposed split target is at least 30 FPS and p95 at most 40 ms without sustained stutter or crashes. If it holds on hardware, measure one phone's input latency next. Otherwise profile rendering at the lower resolution first. Keep the physical record separate from desktop results.

## Diagnosis and recovery

Use the same adapter with `-Environment Dev` or `-Environment Production`. Inspect `-Action Status`. Use `-Action Recover -Apply` to resolve a pending transaction or `-Action Rollback -Apply` to swap verified releases. Verify again after recovery. Both use the selected environment's retained images independently. Preserve the relay registry, previous images and the original production evidence. Never invoke a historical release controller. The SSH account owns the relay registry at ~/services/relay-platform/state/registry.json.

The relay registers both origins. The web containers use gameportal_ingress and dev-gameportal_ingress with the matching project name and -web alias on port 8080. Only relay_edge/edge may share those bridges. For a probe change, update the trusted probe installed in relay-platform before deploying code that needs the new contract.

## Multi-room and voice on both sites

Deploy the browser scripts, ICU catalogs and room server from one web image. Older pairing payloads are rejected. Allow for session loss on restart and reload all clients, including the TV WebView. Roll back the same set together. The pairing change needs no new media image.

On the same site choose **TVs → Show TV code**. Check that phone digits and QR disappear, only the host shows the code, and the invitation expires after five minutes. Check stale cancellation, replay, self-code, wrong site, competing joiners and the per-source limit on loopback. Verify the joining player warning, then replace a seat during entry. Confirm failed attempts disconnect nobody. Check both local phone QR destinations and six-digit codes after success. Do not record active codes.

Use three TVs and five phones. Check the host selection, language, roster, scores and guest permissions. Take one guest offline and restore it within 60 seconds. Expect 3 → 2 → 3, including empty rooms. With only the host online check 1 and the reconnect indicator until expiry. Check host expiry and cleanup. Repeat with voice unavailable and invite another TV at full seat capacity. Leave and remove guests during play.

Record results of `npm.cmd run check`, `npm.cmd test`, `npm.cmd run test:browser` and `npm.cmd run test:docker` separately from live transport and physical checks. Loopback tests control permission and grant timing and simulate 390 × 285 and 320 × 285 CSS pixels. On iPhone Safari with the native keyboard open, repeat in EN and PL. Tap the Category Rush input, Send and both mic controls. Check feedback, caret, draft, drawing tools, guess slots and repairs. Verify first hold, release before permission, denial and Retry, takeover, pause and Turn off, interruption and a new listener during speech. Check the inline audience notice and absence of application prompts. Record the model, OS, browser, keyboard and build.

On Chromecast use the physical checklist above. Confirm that playback can be enabled, local speech never loops back, music ducks and recovers, and speaker changes preserve volume, mute, focus and scroll. Record physical results separately from synthetic Chrome audio.

| Environment | Signaling host | ICE UDP | TURN TCP |
| --- | --- | --- | --- |
| dev | dev-gameportal.hereme.no | 49160 | 3479 |
| production | gameportal.hereme.no | 49161 | 3480 |

Each relay directory `~/services/gameportal-voice-<environment>` owns a distinct `identity.pem` with mode 0600 and uid 1000. For a fresh installation generate it there with `openssl genpkey -algorithm ED25519 -out identity.pem` under umask 077 and pin only the public key against the corresponding origin in `server/voice.ts`. Never copy the private key to the checkout or the other environment. Signaling goes out over WSS to the site's `/media`. Keep relay sockets 50000–50999 private. TURN secrets rotate on restart. Leave the gateway and web networks isolated.

For a media release, archive the committed `media/` contents with `git archive --format=tar --output=voice.tar HEAD:media`. Verify its SHA-256 on the relay and extract the contents into a new directory named for the full revision under each environment directory. From the dev revision directory run the following. Use `site=production` from the matching production directory only after dev acceptance and web promotion. Reuse the tested image ID and retain the prior revision and image for recovery.

~~~sh
site=dev
export REVISION="$(basename "$PWD")"
test "$PWD" = "$HOME/services/gameportal-voice-$site/$REVISION" || exit 1
docker compose --env-file "$site.env" config --quiet || exit 1
if [ "$site" = dev ]; then docker compose --env-file "$site.env" build || exit 1; fi
docker image inspect "gameportal-voice:$REVISION" --format '{{.Id}}'
docker compose --env-file "$site.env" up -d --no-build --pull never
docker compose --env-file "$site.env" ps
docker compose --env-file "$site.env" logs --tail 20
~~~

Run `node --test tests/multi-browser.mjs` with `GAMEPORTAL_LIVE=dev` before promotion and `GAMEPORTAL_LIVE=yes` after promotion. Repeat on each site with `FORCE_TURN=1`. Clear both variables afterward. The test uses Chrome synthetic microphones and measures inbound energy and ICE round trip times. On separate networks repeat with four real displays, test removal, forced TURN, permission denial, calls, lock and overlapping voices with music. Record device delay, echo, clipping, load and end-to-end speech latency separately. Check both locales, shared drawing and private controls. The Android wrapper needs an explicit dev start URL.

If audio fails, inspect the media logs and WSS reachability. Use `docker compose --env-file "$site.env" stop forwarder` with the current revision exported to disable voice without restarting games. To recover, switch to the last verified directory, export its revision, check the retained image ID and run the same activation and live tests with the site's key. For web rollback follow the target's Rollback and Verify procedure above. Compare both release records.
