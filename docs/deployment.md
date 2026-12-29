# Deployment

Live site: [bock.triclavian.workers.dev](https://bock.triclavian.workers.dev). The public Worker serves pages and APIs with the `bock-progress` D1 database (`DB`). Its static assets ship in the same release.

## CI and release flow

- **Pull requests (`.github/workflows/checks.yml`):** Run `npm ci` and `npm run verify` on Node 22 and 24 without Cloudflare credentials.
- **Production (`.github/workflows/deploy.yml`):** Runs on pushes to `main` (or manual dispatch) in `triclavian/bock`:
  1. Builds and verifies the Worker and static files (`dist/server/index.js` and `dist/static/`) with no secrets.
  2. Uses `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the `production` environment to run:
     - `node ops/schema.mjs` — validates applied migration checksums, applies pending SQL from `drizzle/`, and runs `PRAGMA foreign_key_check`.
     - `node ops/deploy.mjs` — uploads the Worker with D1 binding `DB`, enables `workers.dev`, registers the cron schedule (`* * * * *`), and smoke-tests a WebP, a PDF, `/`, `/api/tracking` and `/api/community-stats`. The last check can populate that day’s shared report.

## Static assets

The build decodes the two image catalogs into `dist/static/assets/` and copies the favicon and guide PDFs into the static directory. Keep the catalogs as build inputs for the automated egg sync. Only the static directory is public.

`ops/assets.mjs` submits all paths, sizes and hashes to the [Cloudflare upload API](https://developers.cloudflare.com/workers/static-assets/direct-upload/). Legacy PNG paths for WebP artwork reference the same hash. Each requested batch uses the upload session token. With no missing files, the session token is already the completion token. Only the public Worker receives the completed asset set. To roll back, restore the matching code and assets together.

## Cron schedule

One `* * * * *` trigger invokes `scheduled` in `src/server/worker.js`. Idle minutes return without network or database calls. Collection still runs only at 21:00–22:59 `America/Chicago` year-round (up to 3,600 single-account attempts per night). When a wasmegg check overlaps, both tasks run independently and the Worker waits for both before reporting errors.

## Recovery

- Migration 0010 rebuilds both tables. `ops/schema.mjs` submits the statements together in one [D1 REST batch](https://developers.cloudflare.com/api/d1/methods/query/). Check available space for the temporary copy and verify a backup before deploying. Schedule the upgrade outside the nightly collection window.
- Progress reads and writes may fail between the schema change and the rollout of both Workers. If deployment stops, check `bock_migrations` and the live table definitions before retrying.
- After 0010, both Workers need the integer account keys and typed snapshot columns. A rollback to a pre-0010 bundle would break progress reads and writes. Deploy a compatible fix to both Workers.
- **Schema fix:** Never modify applied migrations in `drizzle/`; create a new forward migration instead. Verify a D1 backup before any destructive database operation.

## Nightly capacity and checks

Deployment uploads the same tested bundle to a private `bock-collector` Worker, disables its workers.dev and preview URLs, and binds it to `bock` as `COLLECTOR`. Both use the same D1 database. The publisher needs permission to create that second Worker. No new public endpoint is required.

Each tick starts up to 30 collection calls with at most two in flight. Dispatch stops on an empty queue, after three consecutive invocation errors or after 55 seconds. Each call claims and processes one account. This fits the [32-invocation limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/#limits) and isolates backup processing per invocation. The ceiling is 3,600 attempts across two hours. A visit can satisfy daily collection, while retries consume slots. Sustaining 3,000 attempts requires about 25 per minute. Slow upstream calls and Worker CPU limits can reduce throughput.

After rollout, monitor both Workers for CPU errors and D1 for database size and rows read/written. Check the remaining queue after 23:00 Chicago time with the local date substituted for the parameter.

```sql
SELECT count(*) AS pending FROM player_accounts
WHERE tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < ?);
```

Monitor usage against the [D1 storage limits](https://developers.cloudflare.com/d1/platform/limits/). A local SQLite simulation used 3,000 synthetic accounts with 30 daily saves each, ten ships and 20 legendary types. Each run retained all 90,000 snapshots. The table shows active database pages including indexes, excluding free pages.

| Legendary counts changed | Before 0010 | After 0010 | Reduction |
| ------------------------ | ----------: | ---------: | --------: |
| Never                    |     56.6 MB |     9.1 MB |       84% |
| Weekly                   |     56.6 MB |    11.4 MB |       80% |
| Daily                    |     56.6 MB |    26.0 MB |       54% |

Actual storage depends on inventory size, changes and sampling frequency. Freed pages can be reused, so the database file may stay the same size immediately after migration. History is never aged out automatically.

## Custom eggs, contracts, and seasons

Set `GH_DISPATCH_TOKEN` as an encrypted secret on the public `bock` Worker. Use a fine-grained GitHub token limited to `triclavian/bock` with Actions read and write. The upload preserves secret bindings. The private collector needs no token. Check that the secret is present after rollout and rotate it before expiry.

The Worker checks the public `periodicals/data` directory once per poll. It compares only the Git blob hashes of `contracts.json`, `customeggs.json` and `contractseasons.json`. No player data goes to GitHub.

- At 16:00–16:10 and 17:00–17:10 UTC, check every minute.
- Elsewhere in 16:00–18:59 UTC, check at minutes 01, 06, 11, …, 56.
- All other hours, check at 02 and 32. Every five minutes between those checks, D1 allows a retry only for initialization, an error or an unfinished sync.

A new set of hashes or the first poll at or after 11:02 a.m. Chicago time dispatches **Sync wasmegg data** on `main`. The daily check picks up records published before their start time. Each run reads all three files at one pinned revision and verifies their hashes against the dispatch before importing. The workflow updates `assets.json`, `farm-facts.json`, `contract-facts.json`, `season-facts.json` and the prophecy target in `completion-facts.json`.

The public archive uses anonymous reads with authenticated fallback on GitHub rate limits. If a poll fails, inspect `last_error` in `wasmegg_sync` for the failed stage and HTTP status when available. The next admitted poll clears it. No response bodies or credentials are recorded.

The first poll after migration initializes `wasmegg_sync` and triggers a check. Later polls check the pending GitHub run ID before dispatching again. Success means the sync workflow finished, including a no-op or a PR held for review. Production deployment runs separately. A failed dispatch, unsuccessful run or run still missing or incomplete after 30 minutes is retried up to three total attempts per release day and file set. After that, check Worker trigger events, token permissions and [sync runs](https://github.com/triclavian/bock/actions/workflows/wasmegg.yml). An independent daily GitHub schedule at 18:23 UTC and manual runs with the optional input blank bypass the Worker.

The PR title and summary compare the final snapshot against the checked-out main branch, including every change still pending review. The public archive supplies history without putting a player ID in CI. Live farms can fetch missing details directly from Auxbrain before this snapshot ships.

Enable **Allow GitHub Actions to create and approve pull requests** under Settings → Actions → General. The workflow uses the built-in token to open a PR on `automation/wasmegg` after `npm run verify` passes. When the diff is purely additive within safety bounds (only allowlisted data files changed, no existing eggs/contracts/seasons/prophecy entries modified or dropped, bounded additions, icon and bundle sizes under caps), it squash-merges the PR and dispatches `deploy.yml` on `main`. Any unexpected mutation or oversized change leaves the PR open with the guardrail reasons listed for manual review. Run it manually on main for a single check. An unchanged snapshot or one already awaiting review does nothing.

New icons must match the Auxbrain URL and SHA-256 in the egg record. The sync converts them to WebP at up to 256 px. The importer retains repeated contract runs, skips future starts and rejects missing history.

## Nightly progress report

Open [Actions → Nightly progress](https://github.com/triclavian/bock/actions/workflows/progress.yml) and select a run for aggregate coverage. The workflow runs at 05:17 UTC and on changes to the report. **Run workflow** on main rechecks the latest closed Chicago window without starting collection. GitHub may delay scheduled runs.

Any overdue farm, empty cohort or unavailable count fails the check. For overdue farms, check **bock → Settings → Trigger Events → View events** and **bock-collector → Metrics** in Cloudflare. Check collector errors and CPU usage, then compare retries with the backlog. Counts include currently enabled farms created before the 11 pm cutoff. Later visits can clear overdue status. The report measures coverage and cannot prove every trigger succeeded.
