# Part 2 local verification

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
