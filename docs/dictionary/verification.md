# Category Rush local verification

## Polish Full rehearsal

Windows with Node 24.20.0, based on `tokams/gameportal` main at `f99ba7819c51968e7132c73ef035b1604f0800c0`. The real v1 database was created locally from that checkout in a new temporary directory. A separate test starts from an empty directory on every invocation. No service data, remote provider or hosted environment is needed. Keep the extraction private and use the [staging and backup procedure](../runbooks/dictionary.md#stage-the-polish-full-bundle).

```powershell
$bundle = (Resolve-Path '.\game_proposals\Gameportal-Category-Rush-PL-Codex').Path
Push-Location $bundle
node.exe tools/verify.mjs
Pop-Location
npm.cmd ci
node.exe "$bundle\tools\verify.mjs" --repo .
# Use the isolated data root, initialization, migration and validation from the runbook.
npm.cmd run dictionary -- import --csv "$bundle\batches\direct\01-country-01.csv" --manifest "$bundle\batches\direct\01-country-01.json" --locale pl --category country --dry-run
npm.cmd run dictionary -- import-bundle --bundle "$bundle" --dry-run
npm.cmd run dictionary -- import-bundle --bundle "$bundle" --stage
npm.cmd run check
node.exe --test tests/dictionary.test.ts tests/classic.test.ts tests/rush.test.ts tests/polish.test.ts
node.exe --test --test-concurrency=1 tests/admin-browser.mjs tests/rush-browser.mjs
npm.cmd test
npm.cmd run benchmark:dictionary
node.exe --expose-gc tests/polish-full.mjs "$bundle"
```

The last command is opt-in and writes only to a new temporary store. It prints the directory for inspection. Remove that rehearsal directory after inspection. It simulates acceptance of all remaining queues to exercise Full. Human editorial and terms decisions remain with the operator.

### Results

- Both verifiers passed. The repository accepted all 27 direct files. The offline adapter handled 22 more. The first one-file preview reported 130 collisions. The inventory covers 20 categories, 371,553 primaries and 33,977 aliases. No records were detached or held by the importer. The 208,517 historical exclusions remain outside it.
- Before review, release 1 had 6,298 Polish and 6,489 English legacy memberships, 136 and 142 playable prompts respectively, 40 enabled rules and zero overrides. All 12,389 formerly playable labels survived migration. Existing Polish exclusions were Y for cities, EU for animals and NT for vegetables. Existing English rules and all eligible English lookup groups, examples and spellings stayed identical across release and restoration. In a separate v1 rehearsal, a disabled Polish label was protected, a manual English priority survived and a disabled category kept its rule.
- The disjoint proposal totals below account for every input. Flags overlap across queues. For example, 3,270 records have AI groupings and 1,198 have different normalization keys. The server retained 6,294 distinct Polish legacy keys. The source normalizer folds the two spellings of Da Nang together. Exactly 6,293 package keys overlapped legacy data and 403 were aliases.

| Review queue | Records |
| --- | ---: |
| Straightforward additions | 353,582 |
| Source aliases | 30,636 |
| Existing spelling collisions | 6,293 |
| AI groupings outside collisions | 2,867 |
| Other AI display forms | 4,466 |
| Different normalization keys | 1,188 |
| Evidence requiring separate inspection | 6,498 |
| Changed, removed or skipped on first stage | 0 |
| Total | 405,530 |

- All 40,428 blank URLs retained offline attribution. Across all inputs 389,999 had one exact QID, 6,725 had several and 8,806 had none. Normalized-only matches stayed supporting evidence. No new provider terms were inferred. The verified package has owner authorization, with unknown historical legacy terms preserved. The export and reimport of Polish country U retained the primary, blank evidence and original IDs.
- Missing input, altered bytes, wrong parent, duplicate, malformed CSV, full scope, external junction and untrusted inventory tests failed closed. A forced abort in child 3 preserved checkpoint 250. The first two finished children could not be approved. Recovery reused the same parent. Stale review and partial publication failed. Repeating pending and completed stages preserved all 98 preview and staging jobs and left no undecided stage proposals after review.
- Full contained 411,828 Polish memberships, 405,531 distinct category and server key pairs and 394,451 reachable spellings on 410 eligible prompts. The 6,413 out-of-alphabet inputs remained private source records. All 200 sample cases and 56 strict comparison cases passed. The only positive samples without a drawable prompt were car Volkswagen and band Queen, including their lowercase guesses. Both were found in the snapshot. Q, V and X stayed excluded.
- Both requested Classic rounds produced 5, 5, 10, 0. The two linked TVs and eight seats agreed, including stale revisions, a deadline submission and private phone awards. The single correct player received 15. Cross-initial USA and Stany Zjednoczone shared a group, each under its own initial. The earlier match retained its prompt through publication. Restoration to release 1 left all Full draft decisions and earlier snapshot lookups available.

### Measured on the local Windows machine

The check, 16 focused unit tests, 83 repository tests, five focused Chrome tests and the baseline benchmark passed. A separate authenticated Chrome session against the staged v1 copy exercised Polish confirmation, approved the 353,582 straightforward rows and inspected the collision queue. Publication remained blocked until review was complete. The following measurements are from the independent Full rehearsal on Node 24.20.0. Other checks ran concurrently for part of the run.

| Operation | Elapsed |
| --- | ---: |
| Full preview | 91.36 s |
| Successful stage after checkpoint interruption, including revalidation | 96.40 s |
| Repeat while pending / after review | 1.04 s / 1.16 s |
| Confirmed straightforward approval / all simulated review | 120.63 s / 144.63 s |
| Draft index build | 702 ms |
| Publication with snapshot | 23.91 s |
| Reopen Full on a new connection | 786 ms |
| Restore previous version | 1.21 s |

The clean, uninterrupted stage on a separate v1 copy with operator edits took 105.04 s. The repeated Full worker process peaked at 640.02 MiB RSS. Holding another Full index added 5.59 MiB of collected JS heap, with 180.10 MiB process RSS at that measurement. After publishing, the database including snapshots was 1,669.89 MiB, WAL 453.90 MiB and shared memory 0.91 MiB. After rollback and a truncating checkpoint the database was 1,669.90 MiB and WAL was empty. The hosted 128 MiB profile is unverified and below measured local memory use.

The largest famous-person bucket was J with 30,678 memberships and 92 in-memory typo candidates. Measurements used 50 warm-up and 500 measured eight-lookup bursts per case. Exact used an Extended spelling. Times are microseconds.

| Lookup | Median | p95 | Eight, median | Eight, p95 |
| --- | ---: | ---: | ---: | ---: |
| Exact | 20.0 | 31.4 | 162.9 | 277.4 |
| Accepted typo | 92.8 | 204.0 | 781.9 | 1,581.9 |
| Miss | 154.7 | 406.3 | 1,306.8 | 3,235.5 |

## Original Part 2 verification

2026-12-19, starting from main at `4de1f0d`. No external answer data, provider access, or deployment was used.

## Reproduce

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:browser
npm.cmd run test:docker
npm.cmd run benchmark:dictionary
```

For a smaller loop, run `node.exe --test tests/rush.test.ts tests/classic.test.ts tests/dictionary.test.ts` and `node.exe --test --test-concurrency=1 tests/admin-browser.mjs tests/rush-browser.mjs`. Use the [operator guide](../runbooks/dictionary.md) for the CLI and authenticated portal.

## Observations

- TypeScript, public UI checks and bilingual catalog validation passed. All 79 automated tests, 37 local Chrome checks and five Docker checks passed. The focused five browser checks passed again after sharing the gallery artwork.
- The empty CLI database reported 12,770 additions and 17 normalized spelling collisions in the dry run. Migration preserved all 12,787 labels as separate memberships. All 12,389 previously playable labels remained playable. Normalization changed 240 initials and admitted 104 additional playable labels. Each language has seven populated categories and thirteen awaiting data.
- Exporting the 148 Polish city records under W and reimporting them skipped all 148 on preview and staging. The sample [CSV](answers.csv) and [manifest](manifest.json) are a smaller export of 11 Polish country labels. A browser download matched the CSV byte for byte.
- A forced SQLite write interruption after one complete batch recovered from checkpoint 250. A stale batch approval, incomplete review and invalid alias draft each failed without switching the live release. Tests covered source terms, checksums, line numbers, scope, local overrides, grouped reports, language-specific category activation, pinned matches and rollback. Copying a closed test database to an empty directory preserved release 2, the audit record and all 40 coverage rows. Docker replacement retained a test audit entry.
- Desktop Chrome ran two linked TVs with eight phone pages in Classic for each language, including revisions, page reload, hidden answers and the result table. The two-phone Rush runs exercised keyboard and private retries. Server tests also covered the five scoring examples, pauses, deadline boundary, disconnected submissions, duplicate groups, tied ranks and repeated timeouts.

## Lookup measurements

One Windows run on Node 24.20.0 used 278 representative playable prompts, 50 warm-up bursts and 500 measured bursts of eight lookups per case. Durations below are microseconds. The full SQLite baseline was 16.30 MiB after WAL checkpoint. Loading a second index took 166.8 ms and added about 2.8 MiB of heap after garbage collection. The benchmark process with both indexes resident reported 113.25 MiB RSS.

| Lookup | Median | p95 | Eight lookups, median | Eight lookups, p95 |
| --- | ---: | ---: | ---: | ---: |
| Exact | 1.0 | 2.8 | 10.4 | 27.3 |
| Accepted typo | 15.0 | 138.1 | 131.8 | 1,070.9 |
| Miss | 15.6 | 191.1 | 138.0 | 1,544.3 |

During the full 12,787-row preview, a 10 ms timer scored 60 eight-player Classic rounds with correct awards. The longest observed interval was 23.9 ms. These numbers depend on hardware and concurrent load.

An isolated Linux container with the hosted Node flags, 128 MiB and 0.5 CPU completed operator sign-in and a full repository preview. Sampled anonymous memory peaked at 96 MiB. Total usage including filesystem cache reached the cap. The cgroup recorded zero OOM events or kills. Separate Docker checks exercised an eight-kart Race on each configured origin. Simultaneous import and Race load, larger datasets, physical TV controls and the hosted relay mounts remain unverified.
