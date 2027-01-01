# Database

Cloudflare binds the private D1 (SQLite) database as `DB`. The schema lives in `db/schema.ts` with SQL migrations in `drizzle/`.

## Tables

| Table                | Purpose                                                                            |
| -------------------- | ---------------------------------------------------------------------------------- |
| `player_accounts`    | Opted-in Egg IDs, community lookup preference, collector leases                    |
| `progress_snapshots` | Changed hourly saves and immediate milestones                                      |
| `community_stats`    | One rounded daily report shared by all visitors                                    |
| `wasmegg_sync`       | One row for the poll time, archive hashes, release day, GitHub run and retry state |

- `progress_snapshots` uses `(account_id, saved_at)` as its `WITHOUT ROWID` primary key. The account ID references `player_accounts.id` with `ON DELETE CASCADE`.
- Routine inserts require `tracking_enabled = 1`. Opt-out deletes the `player_accounts` row, removing all associated history atomically.

## Sampling rules

- Recorded at most once per game-save hour, plus immediate writes on PE, TE, prestige, or PoV-shift milestones.
- Save times use whole Unix seconds. Duplicate, older and unchanged saves are skipped. Successful collection still updates the account even when no snapshot is added.

## Chart projections and pagination

- `POST /api/progress` projects up to 250 rows per page, newest first. The browser follows the exclusive `before` cursor until it reaches the end and uses `after` to refresh only newer saves.
- Migration 0010 backfills the older JSON layouts into typed columns. When several saves share a second, it keeps the latest one. Completion scores are stored in tenths. The home-only flag and reset count identify ascension baselines.
- Ship IDs 0–10 each use four bits in `ship_stars`. The lowest four bits hold ID 0. Values 0–8 are earned stars, 15 marks an absent ship, and a null column means unknown ship history. Mission points are discarded after calculating stars.
- `legendaries` stores a sorted JSON map on the first save and whenever counts change. An empty map records a known empty inventory, JSON `null` preserves unknown legacy data, and SQL `NULL` repeats the previous value. A partial index locates the last change at or before the oldest row on a page, even for incremental refreshes. The server carries the map forward and derives inventory totals and unique tier-four counts before projecting charts.
- Normal profile loads combine daily collection and community preference updates. Within an hour, an unchanged preference and a completed collection need no account write. Snapshot sampling runs independently.
- The collector claims one row atomically from indexed ranges for never-collected accounts, previous collection days, due retries and finally expired leases. It checks the lease token again on insert so an in-flight lookup cannot write after an opt-out and re-enrollment. A definitive missing-player response discards an unverified enrollment or pauses collection (`tracking_enabled = 0`) for an account with history while preserving its snapshots. `test/test-collection-scale.mjs` checks the actual query plan and exercises 6,000 accounts.

## Community stats

The first `GET /api/community-stats` each Chicago day replaces a single cached report. A conditional write makes concurrent readers use the same result. The tracked count includes all enabled accounts, rounded to tens and hidden below ten. Each distribution uses one latest save per enabled account with known data. Legendary totals count copies from the last inventory change, excluding unknown inventories.

Migration 0012 adds nullable lifetime craft and completed mission counts to `player_accounts`. Visits and nightly collection use the same counts as the Game Completion export, keeping only the latest pair and its save time. Older saves cannot overwrite newer counts. Farms without these counts are excluded from the respective distribution until their next collection.

The query returns separate cumulative counts at fixed thresholds. The Worker requires 50 observations per metric, combines adjacent ranges until each has at least ten farms and hides binary shares if either side has fewer than ten. Only the rounded report is stored and served. No per-farm values or filters are available.

## Migrations

1. Edit `db/schema.ts`.
2. Run `npm run db:generate` and review the generated SQL in `drizzle/`.
3. Never edit already-applied migration files; always add a new forward migration.
4. Keep `drizzle/meta/` snapshots and `_journal.json` committed alongside the SQL.

`test/test-database.mjs` replays every migration in `drizzle/` against in-memory SQLite, and `ops/schema.mjs` verifies checksums and applies pending migrations before every deploy.
