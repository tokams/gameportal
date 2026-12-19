# 0010. Separate room play from dictionary publication

2026-12-19. Extends [0003](0003-game-rooms.md), [0006](0006-release-environments.md) and [0007](0007-multi-room.md).

## Decision

Keep one room, one match token and one server clock across linked displays. The host chooses Rush or Classic from the existing Category Rush card. Immutable match prompts come from the active dictionary at start. Classic retains the last confirmed submission per seat in memory until reveal. Public views omit answers and correctness during entry. Accepted normalized canonical spellings group duplicates across rooms, including aliases and fuzzy matches. Scoring runs once when play ends. During review, all linked TVs show up to eight rows and each phone receives only its own row. The server includes the last confirmed spelling even for incorrect submissions and separately identifies the accepted dictionary spelling when present. A blank has neither. Render submissions as plain text. Clear the rows when leaving review.

### Round review

During a live Classic review, show shared and unique answers for 2.8 seconds each and the bonus for 3 seconds. Skip absent groups. Roll the totals over 1.1 seconds. Reduced motion and late arrivals open the table immediately. Readiness and scoring stay independent of this presentation. The room owns [seat recovery and removal](0004-display-sessions.md).

Use the existing game envelope and room clock. An accepted Classic save broadcasts the display receipt flags and a private attempt acknowledgement in the sender's snapshot. Preserve the first nonblank save time for the two-second speed cue. Use the latest changed text's active elapsed time and receipt sequence to award the first correct bonus. An identical trimmed NFC resend retains priority. A replacement, including a reversion, gets a fresh position. At lock, store the base award, bonus, delta, total, group number and original group size. Membership changes never rescore a round. Rush still closes on its first correct answer for one point.

Both modes hold results indefinitely while healthy. Only a seated phone can set its vote through `roundReady` with the current match, round and a boolean `ready`. Online seats determine quorum. The room sends presence to matches even without a custom lobby. The match increments its eligibility revision when participation changes. Retain a disconnected player's vote until return or permanent departure. When membership alone creates unanimity, require a fresh positive confirmation with the current `eligibility` revision. No timeout, reconnect, host command or animation advances review. The last confirmation opens a fresh countdown or the finale. Preserve the room's exit pause and 60-second host or minimum-player loss policy during rounds and review.

Draw each round from the selected, published pairs in the frozen match dictionary. Sample a category uniformly, then a letter uniformly within it. Prefer a different category from the last round and a different letter where available. Exhaust the unused pairs before replenishing them. No category rotation limits the next draw.

### Match finale

Keep the curtain, spotlights and avatar movement in the presentation layer. Use the server beat's elapsed time for late arrivals. Reduced motion shows the same state without moving the curtain or portraits. Share the illustrations in `public/rush-icons.js` across TV and phone. Each category and distinction has a separate symbol alongside translated text. Adding a key requires artwork and a coverage check.

Retain compact per-round evidence in memory until disposal. Keep accepted Classic spellings, the original group sizes and final submission order. Discard rejected text after review. Rush records the winner, answer and active time. At the last Ready freeze all retained seats including offline players. Compute competition ranks and all 56 titles once in `server/highlights.ts`. Only a sole leading player or pair can earn a scoring title's points. Each recipient has one entry per title. Later membership changes leave the completed result intact.

Use `finaleRules` for thresholds, payments, scene limits and durations. `server/finale.ts` schedules two player profiles per page, up to six individual award scenes and groups of three remaining awards. The opening projection withholds ranks and prize amounts. Reveal the original scores in order, then itemise bonuses, add points and reorder. Project both podiums for the closing transition. Only this last scene and the settled results include distinctions derived from the final ranks.

A reconnect receives the current revision and elapsed time. Host loss pauses the timeline within the room recovery window. After settlement the ceremony can finish without a phone quorum. Only the verified host display can skip or select the shared results page. No replay or exit during the ceremony. Phones browse their own stats locally. Standings remain until host action.

Keep a single Node 24 service per environment. Each game can register an optional `openStudio` factory alongside its module. The HTTP shell owns the operator account, session, CSRF checks, environment, locale and game cards. Only authenticated requests enter the registered studio. Studio assets live outside `public/`. The server and local runner supply persistent storage explicitly. Embedded room tests use an isolated in-memory SQLite dictionary.

Use Node's SQLite driver in WAL mode and version schema changes with `user_version`. Store one label per source, external ID, language and category membership. A primary has its own entity. An explicit alias refers to its primary. The combined labels table indexes normalized text and initials, keeps source evidence separate from display edits and retains disabled rows. Application-generated snapshot IDs and the active pointer are local to one environment. The data volume must outlive image replacement.

CSV and repository adapters run offline. A worker validates a complete package and computes review proposals in checkpointed batches. Review operates only on finished staging runs. The server builds an index before committing a release or restoring an earlier release. The same transaction changes the active pointer and records the actor. Only after commit does the process exchange its index. Running matches retain their selected prompt objects. Rollback leaves the editable draft intact. First installation validates the legacy baseline before listening. Opening an existing database never automatically republishes it.

## Polish Full inventory

Schema v2 adds a parent association to imports, collision details to proposals and an exact-only flag and indexes to labels and snapshots. A migration from v1 preserves original jobs, priorities, decisions and releases. The existing storage mount remains sufficient for the interface. Old executables check the schema version and require their matching backup.

Only the CLI can supply a folder. The offline worker authenticates the pinned inventory, joins provenance and mappings in connection-local temporary tables and validates every subset before creating jobs. Each child has one explicit category and Polish locale. Identity remains independent of filenames. Retry fences the old attempt at transaction boundaries. Approval requires the whole parent to be staged. Each review transaction checks its draft revision and advances it together with decision counts. Only ordinary additions qualify for confirmed bulk approval. A reviewed bundle with outstanding decisions prevents publication. Superseding a stale run preserves applied labels and the publication guard.

Keep original evidence in the editable record and each snapshot. The two normalization keys, linked sources, exact QID when unique and suggested alias are separate facts. A reviewed Polish alias with mapped legacy evidence may take precedence over the old standalone spelling. Do not infer new equivalences from normalized text or a shared QID.

Use the Core recommendations, existing rules and at least three reachable groups for prompts. Extended labels participate in exact lookup through a prepared query pinned to the release ID. Keeping them outside the in-memory edit-distance buckets bounds candidate counts for large categories. The studio uses workers for expensive database reads, bulk decisions and release preparation. The gameplay thread attaches its own SQLite lookup after the commit. A match retains its selected prompt objects and snapshot ID across publication and restoration.

## Consequences

Room state, private submissions and admin sessions remain ephemeral. The dictionary, original evidence, jobs, audit history and grouped unrecognized guesses survive restarts. The rejection table stores normalized text, language, category, initial, count, last occurrence and review status. Reviewers must treat it as untrusted input. No player or room identifiers enter the table.

Publication copies a full snapshot. Disk consumption grows with releases and stored jobs. Keep backups and monitor free space. The deployment controller must supply separate durable mounts and credentials for Dev and production before enabling the feature. See the [operator guide](../runbooks/dictionary.md).
