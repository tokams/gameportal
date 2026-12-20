# Gameportal releases

Run `node --test tests/lobby-browser.mjs tests/orbit-smoke.mjs` locally. On each verified site run `tests/lobby-browser.mjs` with the corresponding GAMEPORTAL_LIVE value. The HTTPS journey feeds a live invitation through a local canvas video track and the shipped fallback decoder. Check that only one resolve is sent, that reload resumes the same seat and that no camera starts on resume.

Verify both `/landscape.webp` and `/landscape-tv.webp` against the release. On a Chromecast verify that only the smaller landscape downloads. Profile a cold opening and repeated moves with eight players. Record frame intervals and layout counts separately. Check the opening, the full move in both directions and a quick Back. The horizon and staircase should stay attached to the portal without a fade or a visible image boundary.

Verify the header, both portal positions, retained roster, category draft and independent clocks on a Chromecast remote. On an iPhone and Android phone scan the compact, enlarged and plain invitations from the sofa. Center the code and try each zoom level in portrait and landscape. Check that 1× restores the starting view, that tapping zoom never requests another stream and that a code outside the preview cannot join. Focus the code field at 3×. Check the small live preview above the digits, then dismiss the keyboard with Back or by tapping away. The full preview should return at 3× without a prompt. Try denial and verify the small portal and manual entry. Check rotation, backgrounding, explicit resume and a direct link. Record device, OS, browser and distance separately from automated results. Roll back the web image as a unit if setup or joining fails.

Ship the [shared interface](../interface.md) and the server in one release. Verify the installed UI, settings, player menu and bilingual catalogs against the candidate. Run `node --test tests/portal-controls.mjs` locally and on Dev with `GAMEPORTAL_LIVE=dev` separately from any other physics journeys. Confirm that both TVs agree on players and that removed seats cannot resume. Reopen existing tabs after a deployment. A restart ends live sessions.

Before shipping the Category Rush studio, follow the [dictionary runbook](dictionary.md) for independent data volumes, account mounts, backup and restore. Test a container replacement with the same active release ID and operator history. The hosted relay controller must preserve these mounts on promotion and rollback. The image contains neither an operator password nor production data.

For [Snout Scouts](../snout-scouts.md), ship both catalogs, the worker, private house data, pinned Three.js modules and compiled `/snout/` assets together. Run `node --test tests/snout-browser.mjs` with `GAMEPORTAL_LIVE=dev` after verification and `GAMEPORTAL_LIVE=yes` after promotion. Run this separately from the Race room test because both games need the same worker allowance. During the live checks overlap the general portal journeys with the two sequential 3D games. Test the compiled JavaScript entry point under the relay’s 128 MiB ceiling with swap disabled locally. Check the web container restart count and memory events, including during worker startup. Check the physical TV measurements separately. Roll back the entire web image if the house cannot load. No database migration or APK replacement is involved.

For Tower Drop, run the [local verification](../tower-drop.md#local-verification) and check both languages. Include the shared Rapier warm-up, controller, cover, paired catalogs and complete public tower directory in the same image. Verify the Docker check with Race active and check a real linked TV, phone controls, voice, recovery and rematch before promotion.

For local Race playtests, use `npm.cmd run local`. Verify [the shared room flow](../race.md#shared-racing) with `node --test tests/race-room-browser.mjs`. For standalone controls open [Quick race](http://127.0.0.1:8080/fjord-run/playground?mode=quick), [200 m sprint](http://127.0.0.1:8080/fjord-run/playground?mode=sprint) or [the playground](http://127.0.0.1:8080/fjord-run/playground). Run `npm.cmd run test:race` for focused checks. Changes stay on the computer until a separate release is requested. Use the TV as a PC display to test this build on a larger screen.

Install relay-platform beside this checkout. The Windows adapter invokes its PowerShell 5.1 operator over OpenSSH. Review the committed tree first. Only the named local branch is bundled. Uncommitted files are excluded. Run the Docker release rehearsal in relay-platform with `tests/rehearse.ps1`. To release an existing main merge to both sites, fast-forward local dev to main before the dev build. The relay requires the exact same commit for promotion, including any merge commit.

~~~powershell
git switch dev
npm.cmd ci
npm.cmd run check
npm.cmd test
node.exe --test tests/orbit-smoke.mjs
npm.cmd run test:browser
npm.cmd run test:docker
.\deploy\deploy-online.ps1 -Environment Dev -Action Deploy -Plan
.\deploy\deploy-online.ps1 -Environment Dev -Action Deploy -Apply
.\deploy\deploy-online.ps1 -Environment Dev -Action Verify -Apply
$env:GAMEPORTAL_LIVE='dev'
try {
    node.exe --test tests/browser.mjs tests/navigation-browser.mjs tests/rush-browser.mjs
    if ($LASTEXITCODE) { throw 'Dev portal checks failed' }
    node.exe --test tests/race-room-browser.mjs
    if ($LASTEXITCODE) { throw 'Dev Race check failed' }
} finally { Remove-Item Env:GAMEPORTAL_LIVE }
~~~

Stop on failure. Test https://dev-gameportal.hereme.no and record the verified revision. Only after explicit production acceptance, fast-forward main to that SHA and compare it to the live dev status.

~~~powershell
git switch main
git merge --ff-only dev
git rev-parse HEAD
.\deploy\deploy-online.ps1 -Environment Production -Action Promote -Plan
.\deploy\deploy-online.ps1 -Environment Production -Action Promote -Apply
.\deploy\deploy-online.ps1 -Environment Production -Action Verify -Apply
$env:GAMEPORTAL_LIVE='yes'
try {
    node.exe --test tests/browser.mjs tests/navigation-browser.mjs tests/rush-browser.mjs
    if ($LASTEXITCODE) { throw 'Production portal checks failed' }
    node.exe --test tests/race-room-browser.mjs
    if ($LASTEXITCODE) { throw 'Production Race check failed' }
} finally { Remove-Item Env:GAMEPORTAL_LIVE }
~~~

Release the Category Rush server, both controllers, player menu, finale module, styles, catalogs, sounds and fonts together. Include `rush-icons.js` and the `rush-curtain.svg`, `rush-valance.svg` and `rush-wing.svg` artwork. Follow the [backup procedure](dictionary.md#deployment-and-recovery) on each site and verify the retained active release. These features use the existing SQLite schema. Refresh previously opened tabs after deployment.

Check player stats and earned awards before the first score. Verify that the score settles before the curtain opens. Allow 3.1 seconds for each lower placement and 4.5 for first. Check that each avatar lands in its own slot. Match the award emblem to its bonus tile and results card. Watch Ola pass Kuba after the bonuses. Compare a category in settings, the live prompt and review. Run `node --test tests/rush.test.ts` to exercise random selection, sparse choices and the end of a draw pool.

Run `node --test tests/finale.test.ts tests/finale-browser.mjs` locally. For a recording set `PREVIEW` to a local output folder before starting the browser test. The five-round Polish fixture uses the actual game with a fixed deck. Recording starts after the last review table appears, outside the invitation flow. Verify the 720p broadcast, 320px phone, reduced motion, linked reloads, D-pad traversal and replay. The live Rush checks exercise the host skip after the Ready gate. Confirm that both sites serve `rush-finale.js`, `rush-finale.css` and the five new WAV files.

Check that Classic reveals stay visible for 2–3 seconds each. Disconnect a phone in a full room. Only its local TV should show the room code. From a new tab, use that code and the same nickname. Match the request number on the host TV, allow the return and verify the original score and hidden code. Test the remote on both TVs. Only the host can kick. Cancel once, confirm and check the remaining vote count.

During Classic, check both TVs for blue receipt flashes without words, then distinguish a revised miss, shared spellings, the +2 bonus and a blank after timeout. Each phone sees only its own award. Check that Ready and Undo leave scores fixed, including during the reveal. Leave a phone waiting for two minutes. Disconnect it and verify Continue before the next countdown or final scores. Test reduced motion, mute and active voice. In Rush use repeated letters to test private retries without adding synthetic reports to the operator queue.

## Temporary Android TV downloads

Verify each signed APK, embedded start URL, package name, version and signing certificate before pinning its digest in `server/installer.ts`. Release and verify the web service as above. Keep the production signing key private. The web service accepts only the matching bytes for its configured origin. Publishing a link does not change Play Console.

From the repository root, review the target and then apply for the approved site. The operator uses the relay SSH identity, checks the site's revision against local dev or main and compares the HTTPS response with the pinned digest. Record the expiry in UTC. An absent or expired installer returns 404. Check the live URL before directing a tester to it. If a replacement or restart removes the installer, confirm the release again before starting another 24-hour window.

~~~powershell
node.exe deploy/publish-installer.mjs Dev --plan
node.exe deploy/publish-installer.mjs Dev --apply
node.exe deploy/publish-installer.mjs Production --plan
node.exe deploy/publish-installer.mjs Production --apply
~~~

## Routine application updates

For privacy changes, check `/privacy` and `/privacy/pl` on Dev and again on production. Both must return HTTP 200 and readable HTML over trusted HTTPS without signing in or running JavaScript. Check the language links, contact address and current retention practices. Verify worldwide access and test **Settings → Privacy policy** with a remote. Scroll to the contact details and press Back to return to the same room. Use `https://gameportal.hereme.no/privacy` in Play Console only after production passes. Check the [Play checklist](../../wrapper/play/README.md) against the published policy whenever data handling changes.

Schedule around active matches since a restart ends them. The server must return the committed catalog, script and CSS hashes and the same revision over HTTPS and WSS. Retained static images are verified against their original HTTP-only file records. On the public origin, open the home display and verify the QR and six digits before selecting a game. Join two phones, change the host language, select Draw & Guess, test both roles and return to Games. Check the same players and code remain, then end the test session. Confirm the JavaScript hashes and paired catalog checks. Leave the gateway untouched.

For Category Rush, select one round in each language. Confirm a rejected answer stays on its phone, only the first accepted answer scores, and timeout reveals an example. Check shared standings on a guest TV and host-only replay controls. Verify the room code survives a return to Games.

For the controller smoke test, rescan the QR in the joined tab and check the same seat returns. Check nickname, code and both guess modes with the native keyboard open and closed. During play, verify the invitation disappears and enter the previously recorded digits on another phone. Verify it waits without seeing a prompt. Lock the artist's phone and check the same artist resumes with the board intact. Cancel **Exit game** once and verify the timer was frozen. Then confirm the exit and check the waiting phone sees the join form. Select **Games** to check the catalog.

Select **Don’t Press It!** with two players, complete a repair, disconnect and restore a phone, finish the other repair, then replay. Verify a third player on the shelf disables the two-person game.

For releases with background music, check that `/music.json` lists only recordings intended for public download. Verify a range request for the start of a listed M4A returns 206 and `audio/mp4`. Test the speaker button on the display, check the song continues into a match, and confirm controller phones make no music requests.

## Orbit invitations

Deploy the server encoder and four private Orbit templates with the display scripts and stylesheet. Check `/portal-host.js`, `/portal-current.js`, `/style.css` and the four `/portal-*.webp` images against the release. Both GIF endpoints must return 404 without credentials. Run the [local checks](../../README.md#local-development) with `GAMEPORTAL_LIVE` unset. The Orbit smoke test checks spiral rotation, gradual landing, real GIF frame scans and ticket expiry. The Docker test requests both GIFs while an eight-kart race runs. Rebuild the [templates](../../README.md#invitation-modules) when changing the artwork.

1. Check 720p and 1080p on the host and a paired TV. Verify compact and enlarged framing and movement beyond 30 seconds. Expect two private GIF responses per new invitation and no QR worker, canvas or video controls. Open plain during the intro, press Back twice from the nested view, change language and join. Reset during startup and after formation. Check that retired links fail and filling the room hides the digits and artwork. Free a seat and check the formed code returns. Repeat with reduced motion and a blocked GIF.
2. Scan each TV into its own room. Compare compact, enlarged and plain on two phones with fresh codes, up close and at seating distance. Record device, build, display size, lighting, distance, time to first read and misses. Aim for nine correct destinations within two seconds in ten attempts. Keep codes, links and active session screenshots out of the report. Software decoding only checks pixels.
3. On the slowest TV measure cold startup, frame pacing, input latency, memory after repeated resets, hidden-tab work and audio over several minutes. On cold load and refresh, check that the spiral loops until the opening GIF loads, then blends into droplets that turn and settle into the QR over 3.8 seconds. Watch for jumps, pauses, contraction or bursts. A network reconnect should restore the formed code. Verify manual entry. Record hardware results separately from Chrome.

## Directional navigation checks

Run `node.exe --test tests/navigation-browser.mjs` on loopback and again with `GAMEPORTAL_LIVE=dev` after verification. The Chrome journeys use keyboard input and browser Back, including the TV keypad. The other browser suites exercise mouse and phone touch. Run the live voice checks below for media transport.

Record **browser evidence** with the site, web SHA, languages, test results and failures. Keep a separate **physical TV record** with the same web SHA, APK hash and version, start URL, Chromecast model, Android and WebView versions, remote, date, results and remaining gaps. Use a wrapper built for `https://dev-gameportal.hereme.no/`. Check the installed tile and URL before starting. Do not count a Chrome result as physical acceptance.

1. Cold start without a pointer. Check the mint ring before pressing a key. Hold a direction, then hold Select. Confirm movement repeats and activation happens once. Switch language and follow the [display controls](../../README.md#display-controls) in English and Polish.
2. Open the enlarged QR and then plain QR. Back twice must return to Join. The gear shortcut returns directly to the gear. Scroll a long roster. Join and leave with phones, fill the last seat and check focus after an action disappears. Disconnect and reconnect the display, then use Home and reopen the app.
3. From the shelf press Up for TVs. Check the order Voice (when linked), TVs, Players, Settings. Open TVs and press Right for 1. Link by D-pad alone, then by number keys. Hold a number and Select. Check one submission on digit eight and focus returning to TVs on both displays. Back from a visible invitation must cancel it. Try host removal and guest departure with confirmation. Verify both panels remain reachable in play and scores, with Back returning to their own buttons.
4. Change Draw & Guess settings. Complete and replay all three games. In each match press Back to request exit, Back to cancel, then explicitly confirm exit and return to the shelf. Verify a guest cannot trigger these host actions. At the root, Back should leave the app.
5. Cold start offline to reach native Retry. Restore connectivity and press Select once. Verify a fresh page and web focus. Follow the [wrapper device checks](../../wrapper/README.md#device-checks) for native load failures.

## Shared Race on both sites

Compare the two live `/catalog.json` responses after promotion. Check that both sites show Race / Wyścigi, load the shared assets and island geometry and stream matching kart positions to linked TVs. The race room test above uses two displays and four phones, starts eight karts and returns the group to the shelf. Run it while the site's race slot is free. Both sites keep the portal's original content policy and the private collision data stays outside the public tree.

The Docker checks start a race under each site's relay limits. A second independent group must keep its setup and be able to retry after the first worker stops. Cold builds include every route and have the same ten-minute timeout as the relay build.

## Fjord Run on dev

For the island build, run `npm.cmd run test:race` before local browser checks. Follow [the Solvik checks](../solvik.md#checks-and-measurements) for map selection, race and split driving. The image build exports the catalog and compressed island assets. Verify `/fjord-run/islands.js` and each linked island gzip in addition to the scripts. A local build does not authorize a hosted rollout. Keep the editor on loopback.

1. After an authorized dev release, verify the [reference](https://dev-gameportal.hereme.no/fjord-run/), [playground](https://dev-gameportal.hereme.no/fjord-run/playground) and [physics comparison](https://dev-gameportal.hereme.no/fjord-run/physics) through the proxy. Check the revision at `/ready`, both language catalogs, the nested modules, `rapier.js` and `rapier-license.txt` against the release image. Only the two physics documents should allow `script-src 'self' 'wasm-unsafe-eval'`. Check the actual WebView as well. Production must return 404 for the standalone pages, their separate catalog and browser Rapier package. The desktop post-release test exercises the reference in software Chrome.

   ```powershell
   $env:GAMEPORTAL_LIVE = 'dev'
   try { node.exe --test tests/fjord-browser.mjs } finally { Remove-Item Env:GAMEPORTAL_LIVE }
   ```

2. On Chromecast with Google TV, open **Gameportal Dev** at the dev root. Press **Left** from the first game, then **OK** on Race / Wyścigi. Confirm the existing players and TVs remain in their room. Check the loading barrier, local cameras, voice grants, rematch and lobby return. A wrapper already pointing at `https://dev-gameportal.hereme.no/fjord-run/` starts the reference directly. Both use the same site. Back follows history to the shelf or exits at the first entry. No new APK is needed. The production tile cannot open dev. A computer's loopback address is local to that computer.
3. Record model, Android, System WebView, WebGL, web revision and Rapier version. Keep TV settings fixed. At **480 × 270 total** press OK twice for the reference. After the report press OK, select **Physics benchmark** and press OK to repeat with eight active rigid bodies. Both reset the grid, warm up for four seconds and sample 30 seconds per view. Split uses 480 × 135 per camera. Verify both groups of drivers remain active. OK cancels and Home discards a partial run. Check **Retry** after a graphics failure and **Return to reference** when WebAssembly is unavailable.
4. Record FPS, p95 callback interval, percent over 40 ms, p95 simulation step and discarded simulation ms for each row before dismissing it. In the physics menu select **Camera → Split**, then **Resume**. Leave it driving for 15–20 minutes. Repeat both measurements at the same resolution and record heat, pauses, restarts, lost contexts and stutters. Keep hardware rows separate from desktop tests. Callback timing cannot establish display latency. Compare with the owner's approximate 60 FPS observation for the original split run. Lost simulation time matters even at a high frame rate.
5. Try [the playground](../race.md) separately using **OK → Physics playground**. Record handling impressions before choosing a tune. If one view is smooth and split slows down, check camera draw cost. If both are slow, examine step time, wheel queries and colliders first. Keep the original workload and graphics settings for comparable measurements.

6. After an event build reaches dev, press **OK → Quick race** or **OK → 200 m sprint** from the reference. Try solo on the remote, then two seats with a keyboard. Test Manual and Auto launches, steering, braking, a full split race, spectator cycling, rematch, DNF and swapping builds. Check for tread flicker at speed, readable kerbs and slick warnings, Polish labels and lost input in each half. Record TV measurements separately before and after the warm run.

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
