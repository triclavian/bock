# Deployment

Live site: [bock.triclavian.workers.dev](https://bock.triclavian.workers.dev). The Cloudflare Worker serves the page, assets, and API from one bundle (`dist/server/index.js`) bound to the `bock-progress` D1 database (`DB`).

## CI and release flow

- **Pull requests (`.github/workflows/checks.yml`):** Run `npm ci` and `npm run verify` on Node 22 and 24 without Cloudflare credentials.
- **Production (`.github/workflows/deploy.yml`):** Runs on pushes to `main` (or manual dispatch) in `triclavian/bock`:
  1. Builds and verifies the Worker artifact (`dist/server/index.js`) with no secrets.
  2. Uses `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the `production` environment to run:
     - `node ops/schema.mjs` — validates applied migration checksums, applies pending SQL from `drizzle/`, and runs `PRAGMA foreign_key_check`.
     - `node ops/deploy.mjs` — uploads the Worker with D1 binding `DB`, enables `workers.dev`, registers the cron schedule (`* 2,3,4 * * *`), and smoke-tests `/` and `/api/tracking`.

## Cron schedule

`* 2,3,4 * * *` (02:00–04:59 UTC) invokes `scheduled` in `src/server/worker.js`, which filters to 21:00–22:59 `America/Chicago` so collection runs at the same local time year-round (up to 3,600 single-account attempts per night).

## Recovery

- **Code regression:** Revert the commit on `main` and let the deploy workflow re-publish.
- **Schema fix:** Never modify applied migrations in `drizzle/`; create a new forward migration instead. Verify a D1 backup before any destructive database operation.

## Nightly capacity and checks

Deployment uploads the same tested bundle to a private `bock-collector` Worker, disables its workers.dev and preview URLs, and binds it to `bock` as `COLLECTOR`. Both use the same D1 database. The publisher needs permission to create that second Worker. No new public endpoint is required.

Each tick starts up to 30 collection calls with at most two in flight. Dispatch stops on an empty queue, after three consecutive invocation errors or after 55 seconds. At 21:00 a separate private call handles chart maintenance even if collection failed. Each call claims and processes one account. This fits the [32-invocation limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/#limits) and isolates backup processing per invocation. The ceiling is 3,600 attempts across two hours. A visit can satisfy daily collection, while retries consume slots. Sustaining 3,000 attempts requires about 25 per minute. Slow upstream calls and Worker CPU limits can reduce throughput.

After rollout, monitor both Workers for CPU errors and D1 for database size and rows read/written. Check the remaining queue after 23:00 Chicago time with the local date substituted for the parameter.

```sql
SELECT count(*) AS pending FROM player_accounts
WHERE tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < ?);
```

Plan storage expansion before the [500 MB Free database limit](https://developers.cloudflare.com/d1/platform/limits/). A local SQLite simulation adding 90,000 snapshots with ten ships and an empty legendary map grew by 96 MB, about 156 days at 3,000 new snapshots per day starting empty. Larger inventories and more frequent saves shorten that estimate. History is never aged out automatically.
