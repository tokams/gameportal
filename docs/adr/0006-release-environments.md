# 0006. Promote the verified dev image

2026-12-18. Extends ADR 0002.

Build changes from dev. Accept a release by fast-forwarding main to the tested commit and explicitly applying Production. Before production bootstrap or deploy, take a shared lock on dev, require a public active record with matching revision and archive digest and no pending transaction, then verify the running image, private service, HTTPS and WSS. Pin the verified image ID and reuse it under the production tag. Reject conflicting tags. Dev can advance after verification without changing the selected image.

Each environment owns its own Compose project, release tree, lock, internal bridge, DNS alias and runtime origin. Separate origins keep controller invitations and WebSocket checks local to each deployment. Recovery and rollback use only that environment's retained releases. Existing production archives retain their original Compose definitions.

The gateway owns public routing and certificates separately. A new route is a prerequisite for public activation. See the [runbook](../runbooks/releases.md).
