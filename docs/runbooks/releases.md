# Gameportal releases

## Local rehearsal

Run `npm.cmd ci` first to install the WebSocket probe and test dependencies. Use Node 24, Git and a local Linux Docker Engine with Compose. The rehearsal runs a disposable Linux operator with Docker socket access. Only run reviewed code on a development engine. The web container never receives the socket.

```powershell
node.exe --test tests/welcome.test.mjs tests/releases.test.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy/deploy-online.ps1 -Action Bootstrap -Plan
```

The release test creates temporary commits, an isolated internal network, a loopback Caddy instance and an ephemeral CA. It transports the same controller over Docker exec. It checks archive rejection, private bootstrap, HTTPS promotion, A → B → A, connection loss, recovery, failed CSS verification and offline/restart behavior. Expected failure cases emit diagnostics. The test never contacts the relay. It does not exercise the production SSH account, public DNS or certificate authority.

## Routine application updates

Start from a clean checkout after `npm.cmd ci`, type checks, game and browser tests, and the Docker rehearsal. Run `deploy\deploy-online.ps1 -Action Verify -Apply` before changing the service. Schedule around active matches since a restart ends them. Review `-Action Deploy -Plan` and run `-Action Deploy -Apply` to publish the reviewed commit. The server must return the committed catalog, script and CSS hashes and the same revision over HTTPS and WSS. Retained static images are verified against their original HTTP-only file records. On the public origin, open the home display and verify the QR and six digits before selecting a game. Join two phones, change the host language, select Draw & Guess, test both roles and return to Games. Check the same players and code remain, then end the test session. Confirm the JavaScript hashes and paired catalog checks. Leave the gateway untouched.

For the controller smoke test, rescan the QR in the joined tab and check the same seat returns. Check nickname, code and both guess modes with the native keyboard open and closed. During play, verify the invitation disappears and enter the previously recorded digits on another phone. Verify it waits without seeing a prompt. Lock the artist's phone and check the same artist resumes with the board intact. Cancel **Exit game** once and verify the timer was frozen. Then confirm the exit and check the waiting phone sees the join form. Select **Games** to check the catalog.

For the Arcane trial, set the four build values together in `public/arcane.js`. The starting opacity is 0.85, with a 1000 ms delay, a 4000 ms fade and 3000 ms rim lighting. Use the gear menu to confirm the plain invitation works during the fade. Try the enlarged portal, switch to plain and press Back twice. Reset the code and verify the retired link fails. Fill the room and check that both the digits and scan artwork disappear. Free a seat to check the settled image returns.

Use the same TV, camera, distance and brightness for each comparison. Record the build, size, distance, misses and correct destinations within two seconds out of ten attempts. Start with 100%, then 85%, 70% and plain. Compare compact and enlarged at the same distance. Compare 2, 4 and 6 second fades separately. Repeat with live invitations on two different phones. Aim for nine correct recognitions in ten attempts. Screenshot decoding only checks the rendered pixels.

Select **Don’t Press It!** with two players, complete a repair, disconnect and restore a phone, finish the other repair, then replay. Verify a third player on the shelf disables the two-person game.

For releases with background music, check that `/music.json` lists only recordings intended for public download. Verify a range request for the start of a listed M4A returns 206 and `audio/mp4`. Test the speaker button on the display, check the song continues into a match, and confirm controller phones make no music requests.

## First installation

Use a clean checkout with Windows OpenSSH and the existing trusted relay host key. The relay needs Python 3.9+, tar, Docker Compose and local Docker socket access for the deployment account. Check DNS A and any AAAA addresses, host identity, storage, container health, ingress membership and the baseline responses for HerEme, its community, admin and Dongjel as described in [the proposal](../../PROPOSAL.md). Stop if these do not match. Coordinate the gateway maintenance window with the operator.

The commands below are for production rollout. Without `-Apply`, Gameportal only prints a local plan. Each apply uses a fresh run ID. The default key is `$env:USERPROFILE\.ssh\dongjel_relay`. The target is `dongjel@46.251.249.110` and the remote hostname must be `relay`.

1. Run `deploy\deploy-online.ps1 -Action Bootstrap -Apply` from Gameportal. This creates or validates the internal bridge and deploys A privately. Verify the expected revision in the relay record. If the initial build needs replacing before promotion, use Bootstrap with a corrected commit.
2. From HerEme's `hereme-poc`, follow its multi-instance runbook. Plan with `deploy\deploy-online.ps1 -Plan -Gameportal enabled`. Review the fleet and perform the coordinated release with `deploy\deploy-online.ps1 -Gameportal enabled`. This is a full HerEme release. Its script uses different switches.
3. Return to Gameportal. After Caddy obtains the public certificate, run `deploy\deploy-online.ps1 -Action Promote -Apply`. Check the visible label on a laptop and cellular phone. Recheck every baseline service. If the first gateway change fails, restore the prior gateway setting and attachments through HerEme and verify sibling services before stopping the portal.
4. Commit a visible Release B change and run `deploy\deploy-online.ps1 -Action Deploy -Apply`. Run `deploy\deploy-online.ps1 -Action Rollback -Apply` to restore A. Verify the label, revision, image ID and sibling health after each step. Routine portal releases require no gateway change.

## Diagnosis and recovery

Use `deploy\deploy-online.ps1 -Action Verify -Apply` to check the active record against current image identity, container health, private HTTP and, once promoted, trusted HTTPS. The public checks compare readiness and caching, page and CSS hashes, the game script and WebSocket revision for game releases, and a missing asset. A successful deployment record alone does not establish live health.

The authoritative file is `/home/dongjel/services/gameportal/releases.json`. It records active, previous and pending releases with paths and image IDs. A failed cutover emits bounded Compose output, restores the last verified image and still exits unsuccessfully. Failed initial startup removes only the candidate project. If recovery cannot be verified or the session is interrupted, inspect the pending entry and availability of the recorded image. Resolve the reported dependency and run `deploy\deploy-online.ps1 -Action Recover -Apply` to restore and verify the last good release. A normal rollback swaps the two verified releases. A missing or retagged image must be investigated before continuing.

Keep the active and previous release directories and images, all pending evidence and any incident holds. After acceptance review older release directories, unused Gameportal tags and failed uploads for manual removal. Never prune the shared Docker host globally. Do not remove the ingress network on application shutdown.
