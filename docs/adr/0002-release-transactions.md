# 0002. Verify releases before recording a cutover

Accepted 2026-12-17

Gameportal has a single web container. Replacing it can briefly interrupt requests. Each release uses a clean Git archive, SHA-256 transport check, revision tag, pinned image ID and retained Compose definition. A rollback must use the same local image without a pull or rebuild.

Windows PowerShell dispatches one action to the Node 24 operator. Node handles Git, SSH transport and independent public verification using the workstation's TLS trust. The Linux Python controller owns all release transitions under one nonblocking file lock. It clears inherited Compose overrides, writes a pending record before replacement and atomically replaces the state file after success.

The first bootstrap only checks the internal service because the gateway does not yet have a route. Promotion verifies the live service and its HTTPS responses. Each subsequent cutover must pass both checks. The controller requests an acknowledgement for the exact revision and waits up to 60 seconds. Failure restores the previous image and verifies it again. If the operator is gone or restoration fails, the pending record blocks further releases until explicit recovery. See the [runbook](../runbooks/releases.md).

The shared gateway remains under HerEme's release lock and catalog. Gameportal owns the persistent internal network. Its release tooling never changes gateway configuration. Coordinate the one-time gateway rollout separately.
