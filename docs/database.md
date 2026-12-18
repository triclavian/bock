# Database

Cloudflare binds the private D1 database as `DB` during deployment. The three-table model remains:

| Table                | Purpose                                                |
| -------------------- | ------------------------------------------------------ |
| `player_accounts`    | Per-ID preference, lookup consent and collector leases |
| `progress_snapshots` | Hourly player saves plus milestones                    |
| `contract_snapshots` | Fresh co-op observations on an independent cadence     |

History references the natural Egg ID key with cascading foreign keys. Routine inserts atomically require an existing account with `tracking_enabled=1`. Opt-out atomically deletes both kinds of history and the account itself, including its Egg ID. No opt-out record or hashed substitute is retained. No retention cutoff or historical rollup was introduced.

Player snapshots are at least one game-save hour apart, plus immediate PE, TE, prestige or PoV-shift milestones. Duplicate and older saves are skipped. Co-op observations are at least 15 minutes apart, plus the first completion. Embedded old co-op statuses and failed lookups do not count as fresh observations. Teammate keys are contract-scoped SHA-256 digests; raw teammate identifiers are not serialized. Missing farm-save timestamps remain unknown.

Contract JSON version 2 records each member's reported shipped eggs and finalized flag, plus the completion time when available. Finished snapshots stop after the first completed observation. Later incomplete observations can start a replay of the same co-op. Finish-backlog estimates are no longer written or restored: post-completion check-ins replace the timestamps required to reconstruct them. Existing records remain untouched, and active observations keep their usual cadence. No extra completion-history reads are needed.

A request or collector normalizes each backup once and passes that profile to both writers. Full versioned JSON retains farm, inventory and completion details for future projections. Save time and collection time remain separate.

## Chart reads

Migration `0005` adds a nullable, JSON-checked `chart` column with `ALTER TABLE`; it does not rebuild tables or disable foreign keys. New writes store the same compact projection used by the Progress view. Queries read `chart` and select the full document only for a row with a missing or outdated projection. The daily collector gradually backfills up to 100 missing/outdated rows per invocation. `src/chart.js` stamps each projection with `v: CHART_VERSION`. Bump this constant whenever the persisted chart shape changes; both reads and backfill use the same projector and version predicate. Reads immediately reproject old versions from retained raw data, even before backfill runs. The backfill is repeatable and conditional, so concurrent deletion or another backfill cannot recreate data.

`POST /api/progress` returns at most 500 projected rows in descending save-time order. `before` is an exclusive upper cursor; `after` is an exclusive lower bound for incremental refreshes. The browser keeps a bounded per-account session cache, fetches only the new tail on refresh, deduplicates by timestamp and clears its cache after a local history deletion. Sequence guards and cancellation discard stale loads.

Legacy numeric columns remain TEXT in this pass. They store JS double values, and SQLite REAL could represent those values too; integer overflow is not a reason to prefer TEXT over REAL. The new chart projection removes the need to migrate these columns for routine chart reads. A future typed-column cleanup should rebuild only the child table and explicitly test populated upgrades.

## Migrations and validation

Edit `db/schema.ts`, then run `npm run db:generate`. Review generated SQL before accepting it. Applied migrations are immutable. A generated table rebuild is unnecessary for an additive column; `0005` uses the simpler additive operation. Keep schema snapshots and the migration journal with the SQL.

The tests apply all real migrations to in-memory SQLite, including a populated upgrade. They check original values, precision, foreign keys, atomic opt-out rollback, ID isolation, lease claims, chart equivalence, constraints and indexed timeline queries. The deployment runs pending SQL migrations against D1 before uploading the Worker.
