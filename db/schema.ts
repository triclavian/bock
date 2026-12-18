import {
  sqliteTable,
  text,
  real,
  integer,
  primaryKey,
  check,
  index,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// One account per Egg ID. Deleting it cascades to all owned history.
export const playerAccounts = sqliteTable(
  "player_accounts",
  {
    eid: text("eid").primaryKey(),
    trackingEnabled: integer("tracking_enabled").notNull().default(1),
    communityContracts: integer("community_contracts").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    lastSeenAt: integer("last_seen_at"),
    lastCollectedAt: integer("last_collected_at"),
    lastCollectedDay: text("last_collected_day"),
    nextAttemptAt: integer("next_attempt_at").notNull().default(0),
    leaseUntil: integer("lease_until").notNull().default(0),
    leaseToken: text("lease_token"),
  },
  (table) => [
    check(
      "player_accounts_eid",
      sql`length(${table.eid}) = 18 AND substr(${table.eid}, 1, 2) = 'EI' AND substr(${table.eid}, 3) NOT GLOB '*[^0-9]*'`,
    ),
    check("player_accounts_tracking", sql`${table.trackingEnabled} IN (0, 1)`),
    check(
      "player_accounts_community",
      sql`${table.communityContracts} IN (0, 1)`,
    ),
    index("player_accounts_collection_due").on(
      table.trackingEnabled,
      table.leaseUntil,
      table.nextAttemptAt,
      table.lastCollectedDay,
    ),
  ],
);

// Hourly observations plus milestones. Large game values stay as text.
export const progressSnapshots = sqliteTable(
  "progress_snapshots",
  {
    eid: text("eid")
      .notNull()
      .references(() => playerAccounts.eid, { onDelete: "cascade" }),
    savedAt: real("saved_at").notNull(),
    recordedAt: integer("recorded_at").notNull(),
    baseEb: text("base_eb").notNull(),
    soulEggs: text("soul_eggs").notNull(),
    prophecyEggs: integer("prophecy_eggs").notNull(),
    truthEggs: integer("truth_eggs").notNull(),
    goldenEggs: text("golden_eggs").notNull(),
    prestiges: integer("prestiges").notNull(),
    povShifts: integer("pov_shifts"),
    snapshotVersion: integer("snapshot_version").notNull().default(1),
    data: text("data").notNull(),
    chart: text("chart"),
  },
  (table) => [
    check(
      "progress_snapshots_chart_json",
      sql`${table.chart} IS NULL OR json_valid(${table.chart})`,
    ),
    index("progress_legacy_charts")
      .on(table.eid, table.savedAt)
      .where(sql`json_extract(chart,'$.v') IS NOT 2`),
    primaryKey({ columns: [table.eid, table.savedAt] }),
    check(
      "progress_snapshots_time",
      sql`${table.savedAt} > 0 AND ${table.recordedAt} >= 0`,
    ),
    check(
      "progress_snapshots_counts",
      sql`${table.prophecyEggs} >= 0 AND ${table.truthEggs} >= 0 AND ${table.prestiges} >= 0 AND (${table.povShifts} IS NULL OR ${table.povShifts} >= 0)`,
    ),
    check("progress_snapshots_version", sql`${table.snapshotVersion} >= 1`),
    check("progress_snapshots_json", sql`json_valid(${table.data})`),
  ],
);
