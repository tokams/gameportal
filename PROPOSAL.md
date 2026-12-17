# Gameportal on the shared relay

Revised 17 December 2026 · Deployment proposal

**Gameportal will live exclusively at https://gameportal.hereme.no/.** Leave the main HerEme site and its routes unchanged. No redirect or forwarding rule is needed.

The first milestone is a welcome page served over trusted HTTPS from an independent container. Deploy release A, publish a visibly different release B, then restore A without rebuilding. Check HerEme and Dongjel throughout. Games, accounts, QR codes, databases and room services come later.

## Deployment context

Uniweb reports a saved A record for `gameportal` pointing to `46.251.249.110` with a TTL of 600 seconds. Verify public resolution before enabling the host. DNS alone does not configure the web server or issue a certificate.

The following relay details come from the 17 December inspection in the original draft. Recheck them before deployment.

| Item | Observed value |
| --- | --- |
| SSH destination | `dongjel@46.251.249.110` (host reports `relay`) |
| Windows identity | `$env:USERPROFILE\.ssh\dongjel_relay` on the operator machine. Keep the private key there. |
| Runtime | Docker Compose v5.1.4. About 213 GiB disk free and 6 GiB memory available at inspection. Recheck before building. |
| Public gateway | Compose project `hereme_edge`, service `edge` (`hereme_edge-edge-1`), owns TCP 80/443 and UDP 443. Dongjel admin uses TCP 18443. |
| Hereme release | `389aa0eba5021589604203bd5914f682cad3ba3f` under `/home/dongjel/services/hereme-platform/releases/` with a per-run suffix |
| Gateway inputs at runtime | Release file `deploy/platform/management.compose.yaml` plus generated `gateway/compose.json`, `gateway/edge.env` and `gateway/Caddyfile` under `/home/dongjel/services/hereme-platform` |
| Current routes | `hereme.no` forwards to `hereme_main-http:8080`. `tanteulrikkesvei.hereme.no` forwards to `hereme_community-http:8080`. Hereme `/api/ready` returned 200. |

The older single-site Docker instructions predate this deployment. Review the gateway generator in the sibling checkout `../HerEme_Local_Forum_PoC/hereme-poc/` at the revision above.

| Source relative to that checkout | What to reuse |
| --- | --- |
| `deploy/deploy-online.ps1` | Windows SSH options, plan mode, Git archive, SCP, checksum and public release verification. Its deployment and credential retrieval are specific to Hereme. |
| `deploy/platform/fleet.py` | `edge_config()` generates routes **and** network attachments. `publish()` validates Compose, handles rollout versus live changes and reloads Caddy. |
| `deploy/platform/edge/base.caddy` | Existing TLS, forwarding and community defaults. Keep these intact for Hereme. |
| `deploy/platform/release.py` and `docs/runbooks/multi-instance.md` | Review the shared gateway release and recovery procedure before changing it. |

## 1. Build the smallest release

Initialize Git in the Gameportal project if needed. Commit the following files before packaging a release. The deployment script and configuration described here still need to be implemented.

| File | Implementation |
| --- | --- |
| `public/index.html` | Show “Welcome to Gameportal” and a short release label. Include a mobile viewport and link to `/style.css`. |
| `public/style.css` | Use high contrast and responsive type legible on both a phone and a TV. Keep assets local. |
| `Dockerfile` | Use a pinned, unprivileged static server image listening on 8080. Copy only the public files and server configuration. Generate the readiness file at build time from the full Git commit. |
| `deploy/web.conf` | Serve the page at `/`, CSS at `/style.css` and JSON at `/ready`. Set `Cache-Control: no-store` on readiness. Return 404 for unknown files. |
| `deploy/compose.yaml` | Define one service named `web`, its image, resource limits, health check and network. |
| `deploy/deploy-online.ps1` | Implement read-only planning, release, verification and rollback. Stop on failed external commands. |

Use a readiness response with this shape. Replace the placeholder during the build.

```json
{"service":"gameportal","revision":"<full-git-commit>"}
```

Use Compose project `gameportal` and image `gameportal-web:${REVISION}`. Set the build context to `..` relative to the Compose file and pass `REVISION` as a build argument. Start with 128 MiB of memory, 0.5 CPU and restart policy `unless-stopped`. Include an HTTP probe in the image and check `http://127.0.0.1:8080/ready` every 10 seconds with a 3-second timeout and five retries. Publish no host ports. Mount no application volumes, Docker socket or HerEme credentials.

Declare `gameportal_ingress` as an external network with the exact same name in both Compose projects. Give the web service the alias `gameportal-web`. Only the web service and shared Caddy gateway should remain attached.

Before touching the relay, build locally. Use a temporary loopback-only port mapping or a disposable client on a local test network. Verify the page, CSS, exact revision and a missing file. Keep local port mappings out of production.

## 2. Prepare the relay

Run these read-only checks from Windows PowerShell.

```powershell
$key = "$env:USERPROFILE\.ssh\dongjel_relay"
$relay = "dongjel@46.251.249.110"
$opts = @("-i", $key, "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes",
          "-o", "UpdateHostKeys=no", "-o", "ConnectTimeout=8")
Resolve-DnsName gameportal.hereme.no -Type A -Server 1.1.1.1
Resolve-DnsName gameportal.hereme.no -Type AAAA -Server 1.1.1.1
ssh.exe @opts $relay "hostname && docker compose version && docker compose ls && docker ps && docker network ls && df -h / && free -h"
curl.exe -fsS --max-time 10 https://hereme.no/api/ready
```

Require the expected IPv4 address. An absent AAAA record is fine. If IPv6 is advertised, verify that it also reaches this gateway. Stop on a host-key mismatch, unexpected target, conflicting network or unhealthy baseline. Record the live edge revision, configuration inputs, network memberships and responses for HerEme main, community, admin and Dongjel. Preserve the current gateway recovery procedure.

Create the service directory and persistent ingress network once on the relay. If the network already exists, inspect its driver, internal flag and members before reusing it. Run the create command only when absent.

```sh
mkdir -p /home/dongjel/services/gameportal/releases
docker network create --driver bridge --internal gameportal_ingress
```

Keep this network across releases and app shutdowns. The gateway needs it to start while Gameportal is offline.

## 3. Deploy release A privately

1. In plan mode, print the target, source commit, expected image, release directory and checks. Make no changes. Require a clean Git tree for release.
2. Archive the committed tree with `git archive`, calculate SHA-256 and transfer the archive using `scp.exe` with the same SSH options. Use a fresh directory under `/home/dongjel/services/gameportal/releases/<commit>-<run>/`. Verify the checksum on the relay before extraction. Keep the SSH key on Windows.
3. Save the full commit as `REVISION` in the release's `.env` file. Run the following from the extracted release root on the relay, with no conflicting shell override for `REVISION`.

```sh
set -eu
portal_compose() {
  docker compose --env-file .env -p gameportal -f deploy/compose.yaml "$@"
}
portal_compose config --quiet
portal_compose build web
portal_compose up -d --no-build --wait --wait-timeout 90
portal_compose ps
```

4. Use a temporary HTTP client container on `gameportal_ingress` to fetch `http://gameportal-web:8080/ready` and `http://gameportal-web:8080/`. Pull its pinned image in advance and remove the client after the check. Require the correct service, revision and page. Resolve any failure before exposing the hostname.

## 4. Enable the hostname once

Make one reviewed change in the HerEme gateway generator. Add an explicit setting, disabled by default and enabled on this relay. In `fleet.py`, have `edge_config()` generate both the external network attachment for `edge` and a separate top-level Caddy site block when enabled. Preserve all existing host blocks, TLS defaults and disabled-site handling. Keep Gameportal outside the community inventory, workers, backups and database explorer. Leave generated files untouched.

```caddyfile
gameportal.hereme.no {
    reverse_proxy gameportal-web:8080
}
```

Rehearse generation with the setting off, on and on again. Verify that the enabled output contains exactly one host and one attachment, and that disabling removes both. Validate Compose and Caddy configuration before rollout. Use the existing HerEme release procedure to apply the change. Attaching the network may recreate the gateway and briefly interrupt traffic, so coordinate this step with the relay operator. A Caddy reload alone cannot attach the network.

Confirm that Caddy joined the network and obtained a trusted certificate for the hostname. If HTTPS fails, inspect the gateway logs, public DNS and certificate issuance before proceeding. Leave the shared certificate store intact.

## 5. Verify, release again and roll back

Run public checks from Windows with the expected release commit. Require trusted TLS and compare the response body with the build being deployed.

```powershell
$base = "https://gameportal.hereme.no"
$expected = (git rev-parse HEAD).Trim() # For rollback, use release A's recorded commit.
$ready = Invoke-RestMethod "$base/ready" -TimeoutSec 10
if ($ready.service -ne "gameportal" -or $ready.revision -ne $expected) {
    throw "Unexpected Gameportal release"
}
curl.exe -fsS "$base/"
curl.exe -fsS "$base/style.css"
curl.exe -fsS -D - -o NUL "$base/ready"
curl.exe -sS -o NUL -w "%{http_code}" "$base/missing.css"
```

- Confirm the page and CSS return 200, readiness includes `no-store` and the missing file returns 404. Open the page on a laptop and a phone using cellular data.
- Repeat the baseline checks. Verify that the portal container has no published ports. Record release A's path, commit, image ID and tag after checks pass.
- Change the welcome label, commit release B and repeat only the application deployment and verification. Keep A's image and release directory. A single-container replacement may briefly interrupt Gameportal.
- To restore A, enter A's release directory, verify its tag still resolves to its recorded image ID and run the command below. Confirm A's label and revision publicly, then update the active release record. Routine releases and rollbacks require no gateway rollout.

```sh
docker compose --env-file .env -p gameportal -f deploy/compose.yaml up -d --no-build --pull never --wait --wait-timeout 90
```

**Failure handling.** Capture bounded logs and health output before recovery. For an application regression, restore the last verified release. If the first gateway rollout fails, disable the setting through the gateway source and restore the known-good edge configuration and attachments. Verify existing services before stopping the portal. Leave unrelated projects and volumes untouched.

**Completion criteria.** Record evidence of A → B → A over HTTPS, unchanged baseline responses and successful gateway regeneration. In rehearsal, stop the portal and confirm that only its hostname fails, then restart it and verify recovery. Start multiplayer work after these checks pass.

## Later milestone — one screen, one room

Each fresh host page opens its own lobby, even in another tab on the same machine. The host chooses a game from a catalog. The server then issues a short-lived QR invitation for that room. Scanning opens a controller page in the phone browser without creating another host. Multiple phones can join up to the game's player limit.

1. **Session ownership.** A fresh host action creates a random room ID and a separate private host capability held by the tab. Keep it out of URLs and QR codes. Reconnect the current page using that capability. Treat a full reload as a new room initially.
2. **Joining.** Put an expiring invitation in the join URL fragment. Exchange it over HTTPS for a distinct player credential per phone. Enforce capacity, join rate limits and room membership on the server. Close invitations when play starts. An expired link offers a rescan.
3. **Play.** Use HTTPS for creation and joining, then secure WebSockets for state and input. Validate origin, role, room and input sequence. The host dispatches select, start and end actions. Phones send game-specific inputs. The server owns transitions and sends each client only its permitted view. A game module declares its ID, player limits, controls and rules.
4. **Recovery.** Start with one process and in-memory rooms. On host disconnect pause play, allow 60 seconds for authenticated reconnection, then close the room and notify players. Release disconnected controller inputs immediately. Expire idle lobbies after 15 minutes. A restart ends rooms visibly and offers a fresh lobby. These timings are proposed defaults.

The first multiplayer test should open two host tabs, choose the same game in both and join each from a different phone. Verify isolated rosters and inputs, rejection of cross-room commands, controller reconnection, invitation expiry and bounded cleanup after host loss. Define the first game's latency and player-count requirements before implementing this phase.
