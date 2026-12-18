# 0006. Promote the verified dev image

2026-12-18. Updates ADR 0002.

The Windows operator dispatches typed requests to the sibling relay-platform CLI. Only the relay builds and activates releases. It verifies branch bundles, runs the relay-test Docker stage, pins image IDs and holds the registry lock across live dev checks and explicit main promotion. It owns the relay_edge/edge gateway identity and the single durable release history. Existing production and previous image IDs are adopted without restarting the running service.

Each environment has its own internal network, runtime origin and in-memory rooms. The probe in deploy/probe.mjs verifies readiness, catalog and asset hashes and tests both the accepted and rejected WebSocket origins. Install it alongside the trusted relay controller. Retain Compose in this repository for isolated developer tests. See the [runbook](../runbooks/releases.md).
