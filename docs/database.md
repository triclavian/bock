# Database

Cloudflare binds the private D1 (SQLite) database as `DB`. The schema lives in `db/schema.ts` with SQL migrations in `drizzle/`.

## Tables and views

| Object               | Purpose                                                           |
| -------------------- | ----------------------------------------------------------------- |
| `player_accounts`    | Opted-in Egg IDs, community lookup preference, collector leases   |
| `progress_snapshots` | Hourly player saves plus immediate milestone snapshots            |
| `contract_snapshots` | Fresh co-op observations (at least 15 minutes apart + completion) |
| `teammate_history`   | Read-only view linking teammate snapshots across a co-op          |

- `progress_snapshots` and `contract_snapshots` reference `player_accounts.eid` with `ON DELETE CASCADE`.
- Routine inserts require `tracking_enabled = 1`. Opt-out deletes the `player_accounts` row, removing all associated history atomically.
- Teammate keys in `contract_snapshots` are contract-scoped SHA-256 digests; raw peer account IDs are never persisted.

## Sampling rules

- **Player snapshots:** Recorded at most once per game-save hour, plus immediate writes on PE, TE, prestige, or PoV-shift milestones. Duplicate and older saves are ignored. Save time (`saved_at`) and collection time (`recorded_at`) are stored separately.
- **Contract snapshots:** Recorded at least 15 minutes apart, plus the first completed observation. Embedded stale statuses and failed lookups are ignored.

## Chart projections and pagination

- `progress_snapshots.chart` stores a compact JSON projection tagged with `v: CHART_VERSION` (`src/server/chart.js`).
- `POST /api/progress` returns up to 500 rows descending by `saved_at` using exclusive `before` (pagination) and `after` (incremental refresh) cursors. Rows with a missing or outdated `chart` version are reprojected on read from `data` and gradually backfilled (up to 100 rows per scheduled run).
- Bump `CHART_VERSION` whenever the persisted chart shape changes.

## Migrations

1. Edit `db/schema.ts`.
2. Run `npm run db:generate` and review the generated SQL in `drizzle/`.
3. Never edit already-applied migration files; always add a new forward migration.
4. Keep `drizzle/meta/` snapshots and `_journal.json` committed alongside the SQL.

`test/test-database.mjs` replays every migration in `drizzle/` against in-memory SQLite, and `ops/schema.mjs` verifies checksums and applies pending migrations before every deploy.
