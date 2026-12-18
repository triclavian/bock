# Database

Cloudflare binds the private D1 (SQLite) database as `DB`. The schema lives in `db/schema.ts` with SQL migrations in `drizzle/`.

## Tables

| Table                | Purpose                                                         |
| -------------------- | --------------------------------------------------------------- |
| `player_accounts`    | Opted-in Egg IDs, community lookup preference, collector leases |
| `progress_snapshots` | Hourly player saves plus immediate milestone snapshots          |

- `progress_snapshots` references `player_accounts.eid` with `ON DELETE CASCADE`.
- Routine inserts require `tracking_enabled = 1`. Opt-out deletes the `player_accounts` row, removing all associated history atomically.

## Sampling rules

- Recorded at most once per game-save hour, plus immediate writes on PE, TE, prestige, or PoV-shift milestones.
- Duplicate and older saves are ignored. Save time (`saved_at`) and collection time (`recorded_at`) are stored separately.

## Chart projections and pagination

- `progress_snapshots.data` stores only the minimal snapshot fields needed to rebuild charts and track PoV ascension shifts; `progress_snapshots.chart` stores the pre-projected JSON tagged with `v: CHART_VERSION` (`src/server/chart.js`).
- `POST /api/progress` returns up to 500 rows descending by `saved_at` using exclusive `before` (pagination) and `after` (incremental refresh) cursors. Rows with a missing or outdated `chart` version are reprojected on read from `data` and backfilled once per night (up to 100 rows at 21:00 `America/Chicago`).
- New v4 snapshots store scalar values in the existing typed columns, plus ship triples (ID, level, points) and remaining fields in JSON. `restoreSnapshot` supports both layouts. Existing rows need no rewrite.
- The partial index `progress_legacy_charts` includes only stale or missing charts. When changing `CHART_VERSION`, update its literal in the Drizzle schema and generate a matching migration.
- Normal profile loads combine daily collection and community preference updates. Within an hour, an unchanged preference and a completed collection need no account write. Snapshot sampling runs independently.
- The collector claims one row atomically from indexed ranges for never-collected accounts, previous collection days, due retries and finally expired leases. `test/test-collection-scale.mjs` checks the actual query plan and exercises 6,000 accounts.

## Migrations

1. Edit `db/schema.ts`.
2. Run `npm run db:generate` and review the generated SQL in `drizzle/`.
3. Never edit already-applied migration files; always add a new forward migration.
4. Keep `drizzle/meta/` snapshots and `_journal.json` committed alongside the SQL.

`test/test-database.mjs` replays every migration in `drizzle/` against in-memory SQLite, and `ops/schema.mjs` verifies checksums and applies pending migrations before every deploy.
