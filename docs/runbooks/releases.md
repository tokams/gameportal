# Gameportal releases

Install relay-platform beside this checkout. The Windows adapter invokes its PowerShell 5.1 operator over OpenSSH. Review the committed tree first. Only the named local branch is bundled. Uncommitted files are excluded. Run the Docker release rehearsal in relay-platform with `tests/rehearse.ps1`.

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
try { node.exe --test tests/browser.mjs } finally { Remove-Item Env:GAMEPORTAL_LIVE }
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

For the controller smoke test, rescan the QR in the joined tab and check the same seat returns. Check nickname, code and both guess modes with the native keyboard open and closed. During play, verify the invitation disappears and enter the previously recorded digits on another phone. Verify it waits without seeing a prompt. Lock the artist's phone and check the same artist resumes with the board intact. Cancel **Exit game** once and verify the timer was frozen. Then confirm the exit and check the waiting phone sees the join form. Select **Games** to check the catalog.

For the Arcane trial, set the four build values together in `public/arcane.js`. The starting opacity is 0.85, with a 1000 ms delay, a 4000 ms fade and 3000 ms rim lighting. Use the gear menu to confirm the plain invitation works during the fade. Try the enlarged portal, switch to plain and press Back twice. Reset the code and verify the retired link fails. Fill the room and check that both the digits and scan artwork disappear. Free a seat to check the settled image returns.

Use the same TV, camera, distance and brightness for each comparison. Record the build, size, distance, misses and correct destinations within two seconds out of ten attempts. Start with 100%, then 85%, 70% and plain. Compare compact and enlarged at the same distance. Compare 2, 4 and 6 second fades separately. Repeat with live invitations on two different phones. Aim for nine correct recognitions in ten attempts. Screenshot decoding only checks the rendered pixels.

Select **Don’t Press It!** with two players, complete a repair, disconnect and restore a phone, finish the other repair, then replay. Verify a third player on the shelf disables the two-person game.

For releases with background music, check that `/music.json` lists only recordings intended for public download. Verify a range request for the start of a listed M4A returns 206 and `audio/mp4`. Test the speaker button on the display, check the song continues into a match, and confirm controller phones make no music requests.

## Diagnosis and recovery

Use the same adapter with `-Environment Dev` or `-Environment Production`. Inspect `-Action Status`. Use `-Action Recover -Apply` to resolve a pending transaction or `-Action Rollback -Apply` to swap verified releases. Verify again after recovery. Both use the selected environment's retained images independently. Preserve the relay registry, previous images and the original production evidence. Never invoke a historical release controller. The SSH account owns the relay registry at ~/services/relay-platform/state/registry.json.

The relay registers both origins. The web containers use gameportal_ingress and dev-gameportal_ingress with the matching project name and -web alias on port 8080. Only relay_edge/edge may share those bridges. For a probe change, update the trusted probe installed in relay-platform before deploying code that needs the new contract.

## Multi-room dev

Use Settings → Connected TVs on the host and a fresh dev display. Compare the phrases, approve and confirm. Check both QR destinations, the issuing room label and manual digits. Leave and rejoin for a seat move. On a remote use the arrows and OK on the keypad. Check guest recovery within 60 seconds, host expiry and cleanup. Use only the dev origin for this rollout.

The media service lives at ~/services/gameportal-voice-dev/media on relay. Keep its parent identity.pem mode 0600 owned by uid 1000. For a fresh installation generate it there with openssl genpkey -algorithm ED25519 under umask 077, and pin only the public key in server/voice.ts before releasing. Never copy the private key to the checkout. Copy the reviewed media directory to that path, run docker compose build and docker compose up -d, then inspect docker compose ps and docker compose logs --tail 20. The forwarder uses outbound wss://dev-gameportal.hereme.no/media, inbound UDP 49160 for ICE lite, TCP 3479 for TURN and private relay sockets 50000–50999. TURN secrets rotate on restart. Keep the relay gateway and web network isolated.

Run node --test tests/multi-browser.mjs with GAMEPORTAL_LIVE=dev and repeat with FORCE_TURN=1. The test uses Chrome synthetic microphones and measures inbound energy and ICE round trip times. On separate networks repeat with four real displays, test removal, forced TURN, permission denial, calls, lock and overlapping voices with music. Record device delay, echo, clipping, load and end-to-end speech latency separately. Check both locales, shared drawing and private controls. The Android wrapper needs an explicit dev start URL.

If audio fails, inspect the media logs and WSS reachability. Stop the isolated service with docker compose down in its directory to disable voice without restarting games. To recover, redeploy the last reviewed media directory with the same key and confirm fresh mic activation. For web rollback follow the Dev Rollback and Verify procedure above. Compare both release records. The original pre-feature dev revision is 33a343f38a9aacf71212f4a22c15f3505eded922.
