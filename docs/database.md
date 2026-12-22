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

- `POST /api/progress` projects up to 250 rows per page, newest first. The browser follows the exclusive `before` cursor until it reaches the end and uses `after` to refresh only newer saves.
- Version 4 stores scalar values in existing columns and ship triples (ID, level, points) plus remaining fields in JSON. `restoreSnapshot` supports both the older full JSON and compact layouts.
- Version 5 packs farms as [type, egg ID], inventory as [total, rarity counts, unique T4 legendaries], and Virtue as [shifts, resets, locked counts]. Empty Virtue tuples mean five known zero counts with no shifts or resets. Missing Virtue means unknown. Ship points within 1e-8 of a tenth lose floating-point noise. Existing rows remain unchanged.
- Migration 0009 clears derived chart JSON while keeping every source snapshot. New writes leave the nullable `chart` column empty. Charts are computed on read, so chart changes need no backfill.
- Normal profile loads combine daily collection and community preference updates. Within an hour, an unchanged preference and a completed collection need no account write. Snapshot sampling runs independently.
- The collector claims one row atomically from indexed ranges for never-collected accounts, previous collection days, due retries and finally expired leases. `test/test-collection-scale.mjs` checks the actual query plan and exercises 6,000 accounts.

## Migrations

1. Edit `db/schema.ts`.
2. Run `npm run db:generate` and review the generated SQL in `drizzle/`.
3. Never edit already-applied migration files; always add a new forward migration.
4. Keep `drizzle/meta/` snapshots and `_journal.json` committed alongside the SQL.

`test/test-database.mjs` replays every migration in `drizzle/` against in-memory SQLite, and `ops/schema.mjs` verifies checksums and applies pending migrations before every deploy.
