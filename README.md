# Gameportal

Gameportal serves the Release A welcome page from a standalone container. The artwork and CSS are local. There are no scripts or runtime application dependencies.

## Run the local checks

Use Git, Node.js 24 and Docker with Linux containers and Compose. From the repository root in PowerShell run

```powershell
node.exe --test tests/welcome.test.mjs
```

The suite checks the production Compose configuration, rejects a shortened revision and builds the working tree in an isolated Compose project. It passes the current HEAD to the test build. It waits for container health, checks the HTTP responses over a temporary loopback port and removes the test resources. No npm install, external ingress network or relay access is required.

## Preview a committed build

Run these commands from a clean checkout with Docker Desktop running.

```powershell
$env:REVISION = (git rev-parse HEAD).Trim()
docker compose -f deploy/compose.yaml build web
if ($LASTEXITCODE -ne 0) { throw "Build failed" }
docker run --rm -p 127.0.0.1:8080:8080 "gameportal-web:$env:REVISION"
```

Open [the welcome page](http://127.0.0.1:8080/) and [readiness JSON](http://127.0.0.1:8080/ready). Stop the preview with Ctrl+C.

## Service contract

Nginx serves `public/` on port 8080. The build adds `/ready` with the service name `gameportal` and the full commit in `revision`. The endpoint disables caching. Unknown files return 404. Change the visible label in `public/index.html` for the release B rehearsal.

The production Compose definition expects the external, internal-only Docker network `gameportal_ingress`. The gateway will reach the container at `gameportal-web:8080`. See [ADR 0001](docs/adr/0001-static-service.md) and the [deployment proposal](PROPOSAL.md).

## Releases

The [release runbook](docs/runbooks/releases.md) covers local rehearsal, private bootstrap, gateway coordination, HTTPS promotion, rollback and recovery. See [ADR 0002](docs/adr/0002-release-transactions.md) for the transaction boundary. The operator defaults to a local plan. Public rollout is a separate step.
