# 0010. Separate room play from dictionary publication

2026-12-19. Extends [0003](0003-game-rooms.md), [0006](0006-release-environments.md) and [0007](0007-multi-room.md).

## Decision

Keep one room, one match token and one server clock across linked displays. The host chooses Rush or Classic from the existing Category Rush card. Immutable match prompts come from the active dictionary at start. Classic retains the last confirmed submission per seat in memory until reveal. Public views omit answers and correctness during entry. Accepted normalized canonical spellings group duplicates across rooms, including aliases and fuzzy matches. Scoring runs once when play ends. During the eight-second reveal, all linked TVs show up to eight rows and each phone receives only its own row. The server includes the last confirmed spelling even for incorrect submissions and separately identifies the accepted dictionary spelling when present. A blank has neither. Render submissions as plain text. Clear the rows when leaving the reveal. Existing countdown, disconnect, removal and exit rules still apply.

Keep a single Node 24 service per environment. Each game can register an optional `openStudio` factory alongside its module. The HTTP shell owns the operator account, session, CSRF checks, environment, locale and game cards. Only authenticated requests enter the registered studio. Studio assets live outside `public/`. The server and local runner supply persistent storage explicitly. Embedded room tests use an isolated in-memory SQLite dictionary.

Use Node's SQLite driver in WAL mode and version schema changes with `user_version`. Store one label per source, external ID, language and category membership. A primary has its own entity. An explicit alias refers to its primary. The combined labels table indexes normalized text and initials, keeps source evidence separate from display edits and retains disabled rows. Application-generated snapshot IDs and the active pointer are local to one environment. The data volume must outlive image replacement.

CSV and repository adapters run offline. A worker validates a complete package and computes review proposals in checkpointed batches. Review operates only on finished staging runs. The server builds an index before committing a release or restoring an earlier release. The same transaction changes the active pointer and records the actor. Only after commit does the process exchange its index. Running matches retain their selected prompt objects. Rollback leaves the editable draft intact. First installation validates the legacy baseline before listening. Opening an existing database never automatically republishes it.

## Consequences

Room state, private submissions and admin sessions remain ephemeral. The dictionary, original evidence, jobs, audit history and grouped unrecognized guesses survive restarts. The rejection table stores normalized text, language, category, initial, count, last occurrence and review status. Reviewers must treat it as untrusted input. No player or room identifiers enter the table.

Publication copies a full snapshot. Disk consumption grows with releases and stored jobs. Keep backups and monitor free space. The deployment controller must supply separate durable mounts and credentials for Dev and production before enabling the feature. See the [operator guide](../runbooks/dictionary.md).
