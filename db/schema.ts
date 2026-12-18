import {
  sqliteTable,
  sqliteView,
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
      table.lastCollectedDay,
      table.nextAttemptAt,
      table.leaseUntil,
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

// Separate cadence from player backups; same co-op scoped by requesting EI ID.
export const contractSnapshots = sqliteTable(
  "contract_snapshots",
  {
    eid: text("eid")
      .notNull()
      .references(() => playerAccounts.eid, { onDelete: "cascade" }),
    contractId: text("contract_id").notNull(),
    coopId: text("coop_id").notNull(),
    observedAt: real("observed_at").notNull(),
    data: text("data").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.eid, table.contractId, table.coopId, table.observedAt],
    }),
    check("contract_snapshots_time", sql`${table.observedAt} > 0`),
    check(
      "contract_snapshots_identity",
      sql`length(${table.contractId}) > 0 AND length(${table.coopId}) > 0`,
    ),
    check("contract_snapshots_json", sql`json_valid(${table.data})`),
  ],
);

// Analysis projection over existing and future snapshots. A fresh observation
// can link older rows in the same co-op without rewriting historical samples.
export const teammateHistory = sqliteView("teammate_history", {
  contractId: text("contract_id"),
  coopId: text("coop_id"),
  observedAt: real("observed_at"),
  memberKey: text("member_key"),
  playerKey: text("player_key"),
  soulEggs: real("soul_eggs"),
  prophecyEggs: integer("prophecy_eggs"),
  inferredTruthEggs: integer("inferred_truth_eggs"),
  earningsBonus: real("earnings_bonus"),
  artifactTiers: text("artifact_tiers"),
  sample: text("sample"),
}).as(sql`
  WITH members AS (
    SELECT contract_id, coop_id, observed_at, member.value AS sample,
      json_extract(member.value, '$.member') AS member_key,
      json_extract(member.value, '$.playerKey') AS player_key
    FROM contract_snapshots, json_each(data, '$.members') AS member
  ), links AS (
    SELECT member_key, MIN(player_key) AS player_key
    FROM members
    WHERE member_key IS NOT NULL AND player_key IS NOT NULL
    GROUP BY member_key HAVING COUNT(DISTINCT player_key) = 1
  )
  SELECT members.contract_id, members.coop_id, members.observed_at,
    members.member_key, COALESCE(members.player_key, links.player_key) AS player_key,
    json_extract(sample, '$.se') AS soul_eggs,
    json_extract(sample, '$.pe') AS prophecy_eggs,
    json_extract(sample, '$.inferredTe') AS inferred_truth_eggs,
    json_extract(sample, '$.eb') AS earnings_bonus,
    json_extract(sample, '$.artifactTiers') AS artifact_tiers,
    sample
  FROM members LEFT JOIN links ON links.member_key = members.member_key
`);
