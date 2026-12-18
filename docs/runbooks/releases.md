# Gameportal releases

## Local rehearsal

Run `npm.cmd ci` first to install the WebSocket probe and test dependencies. Use Node 24, Git and a local Linux Docker Engine with Compose. The rehearsal runs a disposable Linux operator with Docker socket access. Only run reviewed code on a development engine. The web container never receives the socket.

```powershell
node.exe --test tests/welcome.test.mjs tests/releases.test.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy/deploy-online.ps1 -Environment Dev -Action Bootstrap -Plan
```

The release test creates temporary commits, an isolated internal network, a loopback Caddy instance and an ephemeral CA. It transports the same controller over Docker exec. It checks archive rejection, private bootstrap, HTTPS promotion, A → B → A, connection loss, recovery, failed CSS verification and offline/restart behavior. Expected failure cases emit diagnostics. The test never contacts the relay. It does not exercise the production SSH account, public DNS or certificate authority.

## Dev to production

Use a clean checkout. Branch dev integrates features and branch main tracks accepted releases. Start dev from the deployed Arcane revision or its reviewed successor. Keep unrelated local files in the development checkout. Use the same Git archive settings for both releases.

| Environment | Branch | Host | Project |
| --- | --- | --- | --- |
| Dev | dev | dev-gameportal.hereme.no | dev-gameportal |
| Production | main | gameportal.hereme.no | gameportal |

After initial setup, review each plan before applying. Run from Windows PowerShell with the project execution policy or invoke the script using powershell.exe as above.

~~~powershell
git switch dev
npm.cmd ci
npm.cmd run check
npm.cmd test
npm.cmd run test:browser
npm.cmd run test:docker
.\deploy\deploy-online.ps1 -Environment Dev -Action Verify -Apply
.\deploy\deploy-online.ps1 -Environment Dev -Action Deploy -Plan
.\deploy\deploy-online.ps1 -Environment Dev -Action Deploy -Apply
~~~

Stop on any failure. Run the checks below on dev and record the accepted full SHA. Keep that revision active during promotion. After acceptance, fast-forward main to the accepted SHA and deploy from main.

~~~powershell
git switch main
git merge --ff-only dev
git rev-parse HEAD
.\deploy\deploy-online.ps1 -Environment Production -Action Verify -Apply
.\deploy\deploy-online.ps1 -Environment Production -Action Deploy -Plan
.\deploy\deploy-online.ps1 -Environment Production -Action Deploy -Apply
~~~

Compare HEAD with the accepted SHA before applying. If dev moved or main diverged, integrate and retest on dev. Production rechecks the public dev service and uses its exact image. Each environment has its own rollback and recovery. Promote only marks a private installation public.

## Routine application updates

Schedule around active matches since a restart ends them. The server must return the committed catalog, script and CSS hashes and the same revision over HTTPS and WSS. Retained static images are verified against their original HTTP-only file records. On the public origin, open the home display and verify the QR and six digits before selecting a game. Join two phones, change the host language, select Draw & Guess, test both roles and return to Games. Check the same players and code remain, then end the test session. Confirm the JavaScript hashes and paired catalog checks. Leave the gateway untouched.

For the controller smoke test, rescan the QR in the joined tab and check the same seat returns. Check nickname, code and both guess modes with the native keyboard open and closed. During play, verify the invitation disappears and enter the previously recorded digits on another phone. Verify it waits without seeing a prompt. Lock the artist's phone and check the same artist resumes with the board intact. Cancel **Exit game** once and verify the timer was frozen. Then confirm the exit and check the waiting phone sees the join form. Select **Games** to check the catalog.

For the Arcane trial, set the four build values together in `public/arcane.js`. The starting opacity is 0.85, with a 1000 ms delay, a 4000 ms fade and 3000 ms rim lighting. Use the gear menu to confirm the plain invitation works during the fade. Try the enlarged portal, switch to plain and press Back twice. Reset the code and verify the retired link fails. Fill the room and check that both the digits and scan artwork disappear. Free a seat to check the settled image returns.

Use the same TV, camera, distance and brightness for each comparison. Record the build, size, distance, misses and correct destinations within two seconds out of ten attempts. Start with 100%, then 85%, 70% and plain. Compare compact and enlarged at the same distance. Compare 2, 4 and 6 second fades separately. Repeat with live invitations on two different phones. Aim for nine correct recognitions in ten attempts. Screenshot decoding only checks the rendered pixels.

Select **Don’t Press It!** with two players, complete a repair, disconnect and restore a phone, finish the other repair, then replay. Verify a third player on the shelf disables the two-person game.

For releases with background music, check that `/music.json` lists only recordings intended for public download. Verify a range request for the start of a listed M4A returns 206 and `audio/mp4`. Test the speaker button on the display, check the song continues into a match, and confirm controller phones make no music requests.

## First installation

Use a clean checkout with Windows OpenSSH and the existing trusted relay host key. The relay needs Python 3.9+, tar, Docker Compose and local Docker socket access for the deployment account. Check DNS A and any AAAA addresses, host identity, storage, container health, ingress membership and the baseline responses for HerEme, its community, admin and Dongjel as described in [the proposal](../../PROPOSAL.md). Stop if these do not match. Coordinate the gateway maintenance window with the operator.

Bootstrap Dev first. Select the environment explicitly for each action. The operator defaults to a plan. Apply uses the dongjel_relay key and expects dongjel@46.251.249.110 with hostname relay.

1. Run the operator with -Environment Dev -Action Bootstrap -Apply. Verify the private service and release record.
2. Arrange the route through the gateway owner. The edge must join dev-gameportal_ingress and proxy dev-gameportal.hereme.no to dev-gameportal-web:8080. DNS alone is insufficient. The current HerEme production switch only controls gameportal.hereme.no. Stop until the independent dev route and certificate are available.
3. Run -Environment Dev -Action Promote -Apply and verify HTTPS, WebSockets and the other sites. Test dev before any production release.
4. Existing production uses Deploy. Only for a fresh production installation, repeat Bootstrap and Promote with -Environment Production from main after dev acceptance. Use gameportal_ingress and gameportal-web:8080 for gameportal.hereme.no.

## Diagnosis and recovery

For production substitute Production for Dev in both commands below. Use `deploy\deploy-online.ps1 -Environment Dev -Action Verify -Apply` to check the active record against current image identity, container health, private HTTP and, once promoted, trusted HTTPS. The public checks compare readiness and caching, page and CSS hashes, the game script and WebSocket revision for game releases, and a missing asset. A successful deployment record alone does not establish live health.

Each project owns `/home/dongjel/services/<project>/releases.json`. It records active, previous and pending releases with paths and image IDs. A failed cutover emits bounded Compose output, restores the last verified image and still exits unsuccessfully. Failed initial startup removes only the candidate project. If recovery cannot be verified or the session is interrupted, inspect the pending entry and availability of the recorded image. Resolve the reported dependency and run `deploy\deploy-online.ps1 -Environment Dev -Action Recover -Apply` to restore and verify the last good release. A normal rollback swaps the two verified releases. A missing or retagged image must be investigated before continuing.

Keep the active and previous release directories and images, all pending evidence and any incident holds. After acceptance review older release directories, unused Gameportal tags and failed uploads for manual removal. Never prune the shared Docker host globally. Do not remove the ingress network on application shutdown.
