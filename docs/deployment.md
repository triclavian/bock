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

`* 2,3,4 * * *` (02:00–04:59 UTC) invokes `scheduled` in `src/server/worker.js`, which filters to 21:00–22:59 `America/Chicago` so collection runs at the same local time year-round (up to 120 single-account attempts per night).

## Recovery

- **Code regression:** Revert the commit on `main` and let the deploy workflow re-publish.
- **Schema fix:** Never modify applied migrations in `drizzle/`; create a new forward migration instead. Verify a D1 backup before any destructive database operation.
