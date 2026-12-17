# 0001. Serve the first release as a static container

Accepted 2026-12-17

The first milestone needs a visible release label and a precise way to identify the running build during deployment and rollback. Use a digest-pinned, unprivileged Nginx Alpine image. Bake the page, local assets and revision JSON into the image. The revision identifies the source supplied by the builder. Release tooling must build a clean committed tree to establish that correspondence.

Compose probes HTTP on loopback for live health. The gateway will use the existing shared edge and a dedicated external network. Production publishes no host ports. Local verification uses a separate Compose project and binds only to loopback.

A successful local probe covers the static service. Public DNS, TLS and gateway routing require separate verification during deployment.
