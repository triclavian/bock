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
    id: integer("id").primaryKey(),
    eid: text("eid").notNull().unique(),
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
    activitySavedAt: integer("activity_saved_at"),
    totalCrafts: integer("total_crafts"),
    totalMissions: integer("total_missions"),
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

// Migration 0010 uses WITHOUT ROWID for this composite primary key.
export const progressSnapshots = sqliteTable(
  "progress_snapshots",
  {
    accountId: integer("account_id")
      .notNull()
      .references(() => playerAccounts.id, { onDelete: "cascade" }),
    savedAt: integer("saved_at").notNull(),
    baseEb: real("base_eb").notNull(),
    soulEggs: real("soul_eggs").notNull(),
    prophecyEggs: integer("prophecy_eggs").notNull(),
    truthEggs: integer("truth_eggs").notNull(),
    goldenEggs: integer("golden_eggs").notNull(),
    prestiges: integer("prestiges").notNull(),
    povShifts: integer("pov_shifts"),
    povResets: integer("pov_resets"),
    isHomeOnly: integer("is_home_only").notNull(),
    geEarned: integer("ge_earned"),
    geSpent: integer("ge_spent"),
    scoreX10: integer("score_x10"),
    invCommon: integer("inv_common"),
    invRare: integer("inv_rare"),
    invEpic: integer("inv_epic"),
    te0: integer("te_0"),
    te1: integer("te_1"),
    te2: integer("te_2"),
    te3: integer("te_3"),
    te4: integer("te_4"),
    shipStars: integer("ship_stars"),
    legendaries: text("legendaries"),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.savedAt] }),
    index("progress_snapshots_legendaries")
      .on(table.accountId, table.savedAt)
      .where(sql`${table.legendaries} IS NOT NULL`),
    check("progress_snapshots_time", sql`${table.savedAt} > 0`),
    check(
      "progress_snapshots_counts",
      sql`${table.prophecyEggs} >= 0 AND ${table.truthEggs} >= 0 AND ${table.prestiges} >= 0 AND (${table.povShifts} IS NULL OR ${table.povShifts} >= 0)`,
    ),
    check("progress_snapshots_home", sql`${table.isHomeOnly} IN (0, 1)`),
    check(
      "progress_snapshots_legendaries_json",
      sql`${table.legendaries} IS NULL OR json_valid(${table.legendaries})`,
    ),
  ],
);

// One shared, rounded report. Never store a sequence of account-level changes.
export const communityStats = sqliteTable(
  "community_stats",
  {
    id: integer("id").primaryKey(),
    day: text("day").notNull(),
    report: text("report").notNull(),
  },
  (table) => [check("community_stats_singleton", sql`${table.id} = 1`)],
);

// One outstanding GitHub run for the public wasmegg archive.
export const wasmeggSync = sqliteTable(
  "wasmegg_sync",
  {
    id: integer("id").primaryKey(),
    lastTick: integer("last_tick").notNull(),
    lastError: text("last_error"),
    target: text("target"),
    runId: integer("run_id"),
    startedAt: integer("started_at"),
    attempts: integer("attempts").notNull().default(0),
    succeeded: integer("succeeded").notNull().default(0),
  },
  (table) => [check("wasmegg_sync_singleton", sql`${table.id} = 1`)],
);
