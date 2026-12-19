# Category Rush operator guide

## Start locally

Use the repository's Node 24 toolchain. Open PowerShell in the repository after `npm.cmd ci`. Use a dedicated data directory for a rehearsal. These commands work without a network dataset or provider account.

```powershell
$env:GAMEPORTAL_DATA = Join-Path $env:LOCALAPPDATA 'Gameportal-Rehearsal'
$env:PORTAL_ORIGIN = 'http://127.0.0.1:8080'
npm.cmd run dictionary -- init
npm.cmd run dictionary -- migrate-legacy --dry-run
npm.cmd run dictionary -- migrate-legacy
npm.cmd run dictionary -- validate
```

`init` creates schema version 2. Opening a v1 database applies the additive migration in a transaction. The CLI also accepts `--db <path>` for a specific SQLite file. The normal server startup seeds and validates a fresh database before it listens. Setup is idempotent. A second migration preserves existing publications and local edits. An uninitialized database has no playable index until migration.

Create one account outside the checkout. Restrict the file to the operator and the service identity. Use a password of 14–256 characters. This command reads it from the terminal without echoing it or passing it on the command line.

```powershell
$env:GAMEPORTAL_ADMIN_FILE = Join-Path $env:GAMEPORTAL_DATA 'operator.json'
$OutputEncoding = [Text.UTF8Encoding]::new($false)
[Net.NetworkCredential]::new('', (Read-Host 'Studio password' -AsSecureString)).Password |
    node.exe server/admin/account.ts operator $env:GAMEPORTAL_ADMIN_FILE
npm.cmd run local
```

The account command creates a salted scrypt hash and refuses to overwrite an existing file. Rotate with a new file and restart. The account is read at startup. With no configured account, the admin pages return 503. A bad configured file fails startup. Visit [All games](http://127.0.0.1:8080/admin) in Chrome on loopback. Use HTTPS for hosted sites. The operator session expires after one hour or on sign-out or restart. Sign-in allows six attempts per minute and one password verification at a time. Writes check Origin. Authenticated writes also check the session CSRF token. Never log passwords, cookies, raw requests or uploaded packages.

## Rehearse the workflow

1. Open **Category Rush → Overview** and check the environment. Language in the header changes the studio UI. Dictionary language is an independent filter. Changing either leaves room language alone.
2. Run the following with fresh output paths. The CSV and the matching manifest can also be downloaded separately from **Imports** using the same filters. Export uses the approved source spellings and evidence. Local spelling decisions and priorities live in the database. Back up SQLite to keep them.
3. Inspect both runs. A repository subset should skip all identical rows. In **Dictionary** select Polish and City, search for `Wrocław`, inspect evidence and set example priority to 50000. Save the draft. Larger numbers win.
4. Test `Wroclaw` with initial W in both versions. Check the approved spelling, distance and canonical group. Under **Releases**, validate coverage and publish a short description. Start a new game to use that release. Restore the earlier release and check the active ID. Existing matches keep their original prompts. The draft survives restoration.
5. Open **Rejected answers** to investigate a lead. Use the dictionary and tester links. Stage verified source data before approving anything. An occurrence count never adds a label. Mark a report resolved after investigation.

```powershell
npm.cmd run dictionary -- export --source legacy --locale pl --category city --initial W --csv answers.csv --manifest manifest.json
npm.cmd run dictionary -- import --csv answers.csv --manifest manifest.json --locale pl --category city --dry-run
npm.cmd run dictionary -- import --csv answers.csv --manifest manifest.json --locale pl --category city --stage
```

## Onboard an offline source

Start with the [CSV template](../dictionary/answers.csv) and [matching manifest](../dictionary/manifest.json). These files are an actual export from the repository. The legacy marker `legacy:repository` means the original provider and terms are unknown. The reserved `legacy` source accepts only exact original memberships. Its record IDs are SHA-256 digests of unchanged labels. Original list order determines the initial example priorities. No adjacent spellings are inferred to be aliases.

Use a distinct stable `source_id` and stable provider `record_id` for a new package. The exact header is

```csv
source_id,record_id,category,locale,label,alias_of,evidence_url
```

Use UTF-8, one label per physical line, and quote fields with commas or double quotes. Preserve provider spelling and explicit `pl` or `en` membership. Select category keys from [categories.ts](../../games/category-rush/server/categories.ts). Every alias needs its own ID and the referenced primary in the same package, source, language and category. Use HTTP(S) source and evidence URLs. The service never fetches them. Keep CSV files within 4 MiB and manifests within 64 KiB.

Supply provider, source URL, dataset version, ISO timestamp with offset, license, attribution, filters and the lowercase SHA-256 of the exact CSV bytes. On Windows use `(Get-FileHash -Algorithm SHA256 -LiteralPath answers.csv).Hash.ToLowerInvariant()`. Resolve unclear terms before approval. Choose `filters.scope` equal to `full` only when the package replaces the entire selected scope. Otherwise omissions leave draft records untouched. Explicitly select languages and categories for partial coverage. A drop of over 20 percent in a full scope is flagged for review. Removal requires explicit approval and disables the label.

Preview first. Staging preserves live gameplay. Inspect additions, changes, collisions, local overrides, missing languages and removals. Select individual proposals or a page to approve, reject or keep local decisions. Finish every review in which you approved part of a batch before validating and publishing. Link verified aliases using the complete primary ID shown under Dictionary. Restore a primary before publishing dependent aliases. A category needs an enabled rule and three distinct canonical answers on at least one permitted initial. Rules and exclusions apply independently by language. Use the category filter to edit them.

Use Retry after interruption. The same validated input replays from the saved checkpoint in batches of 250. If the draft changed, start a fresh run. A checksum, CSV line or alias failure needs a corrected package. Failed and preview jobs cannot be approved. For another reader implement `Adapter.read(): Package` in [sources.ts](../../games/category-rush/server/sources.ts) and route the validated package through [the import worker](../../games/category-rush/server/imports.ts). Keep provider access outside the running service.

## Stage the Polish Full bundle

Use Node 24 on a private workstation. The rehearsal uses its own new database. Only the owner-authorized `2026.12.19-pl.1-full` inventory is supported. Keep the extraction in private storage outside tracked paths, public assets and the Docker context. The local `game_proposals` directory is already excluded. Never upload the 49 files through the single-file form.

1. Before opening an existing environment with this version, stop writers and take a complete backup as described below. Work on a private staging copy. Match its origin and data directory and verify the path printed by `init`. For a fresh rehearsal use the following PowerShell commands from the checkout. Run the supplied verifier only for this trusted extraction. The CLI reads data files only.

```powershell
npm.cmd ci
$bundle = (Resolve-Path '.\game_proposals\Gameportal-Category-Rush-PL-Codex').Path
$env:GAMEPORTAL_DATA = Join-Path ([IO.Path]::GetTempPath()) ('gp-pl-' + [guid]::NewGuid().ToString('N'))
$env:PORTAL_ORIGIN = 'http://127.0.0.1:8080'
New-Item -ItemType Directory -Path $env:GAMEPORTAL_DATA -ErrorAction Stop | Out-Null
node.exe "$bundle\tools\verify.mjs" --repo .
npm.cmd run dictionary -- init
npm.cmd run dictionary -- migrate-legacy --dry-run
npm.cmd run dictionary -- migrate-legacy
npm.cmd run dictionary -- validate
npm.cmd run dictionary -- import-bundle --bundle "$bundle" --dry-run
npm.cmd run dictionary -- import-bundle --bundle "$bundle" --stage
```

2. Stop at a failed command. Check the digest, active release, source terms, all 49 completed checkpoints and totals before review. Expect 405,530 inputs, including 33,977 aliases, with zero removals. Preview records audit and proposals. Staging leaves gameplay and the editable labels untouched. Keep one writer and wait for the CLI to exit before starting Studio. Rerun the same command after an interruption. An unchanged revision resumes from committed pages of 250. A stale revision requires restaging against current decisions. Repeating a ready or completed stage verifies the inputs and reports the existing jobs.
3. Configure the private account and start the local server as above. Open **Admin → Category Rush → Imports**. Check the staged bundle and its counts. Select the confirmation checkbox and **Approve additions** only after reviewing the summary. Allow the request to finish. A disconnected operator can inspect the remaining counts and resume. Review the other queues separately using their links. Inspect both spellings, IDs, parent, original URL, attribution, prior memberships and local decisions. Keep or reject protected rows. Resolve the primary first and reject dependent aliases when withholding it. A partially accepted bundle blocks publication across all child jobs. Never resolve uncertain terms by editing a manifest.
4. Inspect suggested examples and priorities in **Dictionary**. Check exclusions, disabled categories and the live and draft versions in **Match tester**. Confirm the earlier release ID. Take another stopped backup before publication. With operator approval use **Releases → Validate draft**, inspect coverage and changes, add a summary, then **Publish**. Check new rooms, both languages and a pinned match. The rehearsal script simulates exception approval only in its newly allocated disposable store. It cannot approve an existing environment.
5. To revert gameplay, choose **Restore** beside the previous release. Confirm the active ID and test a fresh room. The draft and decisions survive. A pre-v2 application requires its matching pre-upgrade backup. Keep the storage mount and image label unchanged.

Allow space for the original input, private temporary SQLite files, jobs, backups and each additional full snapshot. A measured local run used over 2 GiB including WAL during publication. The importer exceeded 600 MiB peak RSS during repeated operations. The existing 128 MiB relay profile has no Full capacity sign-off. **Do not run this import on the relay or promote the database without separate resource and recovery testing.** See [local measurements](../dictionary/verification.md).

### Evidence and review

The pinned checksum inventory binds the reviewed manifest terms, original CSV bytes and supporting files. Wikidata structured labels and aliases carry CC0-1.0 per the supplied exports. Original repository terms remain unknown. Permission for this package covers the attributed project and AI contributions, with no common license inferred. Other source versions require new terms review. The importer ignores `review/` and never reads its historical exclusions.

Each proposal keeps the submitted URL, including an empty value, and the exact record ID. Attribution records contain the plan digest, version, tier, display source, AI flags, dataset and server keys, recommendation and priority. A single exact QID is distinguished from supporting rows. Each Wikidata row contains collection, original record ID, QID, spelling, source alias and match type in that order. Legacy spellings and AI suggestions are separate. Each suggestion contains label, proposed primary and origin. Multiple QIDs can describe the same spelling without proving an equivalence.

Use a small category or initial for export. Polish bundle exports include an eighth JSON attribution field. They can round-trip against the matching approved source evidence in that database. Limits remain 4 MiB per CSV and 64 KiB per manifest. To transfer the full release and operator decisions use the complete protected backup. Ordinary CSV sources still require the seven-column format and evidence URLs.

## Deployment and recovery

- Local storage defaults to `.gameportal/local/category-rush.sqlite`. The image uses `GAMEPORTAL_DATA=/var/lib/gameportal` and separates `dev`, `production` and `local` by origin. Compose supplies a project-scoped volume for developer tests. The hosted controller checks the `no.hereme.gameportal.storage=dictionary-v1` image label against the Gameportal storage policy. It mounts the environment’s private `data` directory at that path and its separate `operator.json` read-only via `GAMEPORTAL_ADMIN_FILE`. Provision both through relay-platform before the first release. Check ownership for the image's `node` user. Verify the mount and retained release after replacing the container. Never copy development credentials or data into production.
- Use one writer service. Back up before an image or schema change. Stop the service and any importer, copy the entire environment directory including SQLite sidecars to restricted storage and separately protect the account file. To restore, stop all writers, retain the failed directory for investigation and restore the complete matching backup into an empty directory. Run `npm.cmd run dictionary -- validate --db <restored-file>` with the matching image, start the service and verify the active ID, coverage and match tester before reopening play. Never restore individual WAL files over a newer database.
- Monitor free space, job checkpoints, unresolved reports and audit history. The release history and import inputs consume disk. The live pointer can be rolled back without a restart. Image rollback alone does not roll back SQLite.

## Register another studio

Add `openStudio(path)` to the registered game. Return a game bound to the same store as the studio. Implement `Studio.execute(actor, input)` with a typed command schema, `close()` and a private client directory containing `client.js`, `en.json` and `pl.json`. The shell provides the session, localized title, navigation, environment and checked HTTP transport. The catalog and admin cards share the cover renderer in `public/covers.js`. Games with no factory remain disabled.
