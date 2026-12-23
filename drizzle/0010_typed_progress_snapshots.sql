-- Keep both original tables until the copy finishes, with foreign keys enabled.
CREATE TABLE `__new_player_accounts` (
	`id` integer PRIMARY KEY NOT NULL,
	`eid` text NOT NULL,
	`tracking_enabled` integer DEFAULT 1 NOT NULL,
	`community_contracts` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_seen_at` integer,
	`last_collected_at` integer,
	`last_collected_day` text,
	`next_attempt_at` integer DEFAULT 0 NOT NULL,
	`lease_until` integer DEFAULT 0 NOT NULL,
	`lease_token` text,
	CONSTRAINT "player_accounts_eid" CHECK(length("__new_player_accounts"."eid") = 18 AND substr("__new_player_accounts"."eid", 1, 2) = 'EI' AND substr("__new_player_accounts"."eid", 3) NOT GLOB '*[^0-9]*'),
	CONSTRAINT "player_accounts_tracking" CHECK("__new_player_accounts"."tracking_enabled" IN (0, 1)),
	CONSTRAINT "player_accounts_community" CHECK("__new_player_accounts"."community_contracts" IN (0, 1))
);
--> statement-breakpoint
INSERT INTO `__new_player_accounts`("id", "eid", "tracking_enabled", "community_contracts", "created_at", "updated_at", "last_seen_at", "last_collected_at", "last_collected_day", "next_attempt_at", "lease_until", "lease_token") SELECT rowid, "eid", "tracking_enabled", "community_contracts", "created_at", "updated_at", "last_seen_at", "last_collected_at", "last_collected_day", "next_attempt_at", "lease_until", "lease_token" FROM `player_accounts`;--> statement-breakpoint
CREATE UNIQUE INDEX `player_accounts_eid_unique` ON `__new_player_accounts` (`eid`);--> statement-breakpoint
CREATE TABLE `__new_progress_snapshots` (
	`account_id` integer NOT NULL,
	`saved_at` integer NOT NULL,
	`base_eb` real NOT NULL,
	`soul_eggs` real NOT NULL,
	`prophecy_eggs` integer NOT NULL,
	`truth_eggs` integer NOT NULL,
	`golden_eggs` integer NOT NULL,
	`prestiges` integer NOT NULL,
	`pov_shifts` integer,
	`pov_resets` integer,
	`is_home_only` integer NOT NULL,
	`ge_earned` integer,
	`ge_spent` integer,
	`score_x10` integer,
	`inv_common` integer,
	`inv_rare` integer,
	`inv_epic` integer,
	`te_0` integer,
	`te_1` integer,
	`te_2` integer,
	`te_3` integer,
	`te_4` integer,
	`ship_stars` integer,
	`legendaries` text,
	PRIMARY KEY(`account_id`, `saved_at`),
	FOREIGN KEY (`account_id`) REFERENCES `__new_player_accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "progress_snapshots_time" CHECK("__new_progress_snapshots"."saved_at" > 0),
	CONSTRAINT "progress_snapshots_counts" CHECK("__new_progress_snapshots"."prophecy_eggs" >= 0 AND "__new_progress_snapshots"."truth_eggs" >= 0 AND "__new_progress_snapshots"."prestiges" >= 0 AND ("__new_progress_snapshots"."pov_shifts" IS NULL OR "__new_progress_snapshots"."pov_shifts" >= 0)),
	CONSTRAINT "progress_snapshots_home" CHECK("__new_progress_snapshots"."is_home_only" IN (0, 1)),
	CONSTRAINT "progress_snapshots_legendaries_json" CHECK("__new_progress_snapshots"."legendaries" IS NULL OR json_valid("__new_progress_snapshots"."legendaries"))
) WITHOUT ROWID;
--> statement-breakpoint
INSERT INTO `__new_progress_snapshots`("account_id", "saved_at", "base_eb", "soul_eggs", "prophecy_eggs", "truth_eggs", "golden_eggs", "prestiges", "pov_shifts", "pov_resets", "is_home_only", "ge_earned", "ge_spent", "score_x10", "inv_common", "inv_rare", "inv_epic", "te_0", "te_1", "te_2", "te_3", "te_4", "ship_stars", "legendaries")
-- 0008 already converted earlier payloads to v3 objects. v4 uses ship tuples
-- and a top-level score, and v5 also packs inventory, farms and Virtue.
WITH thresholds(ship, stars) AS (
    VALUES
      (1, '[4, 14]'),
      (2, '[5, 20, 45]'),
      (3, '[5, 20, 45, 85]'),
      (4, '[10, 35, 75, 125]'),
      (5, '[10, 35, 75, 125]'),
      (6, '[10, 35, 75, 125, 185]'),
      (7, '[10, 35, 75, 125, 185]'),
      (8, '[10, 35, 75, 125, 185, 255]'),
      (9, '[10, 35, 75, 125, 185, 255, 335, 435]'),
      (10, '[20, 60, 140, 260, 420, 620, 920, 1420]')
), source AS (
    SELECT a.id AS account_id, p.eid, p.saved_at,
        p.base_eb, p.soul_eggs, p.prophecy_eggs, p.truth_eggs, p.golden_eggs,
        p.prestiges, p.data,
        coalesce(p.pov_shifts, p.data ->> '$.virtue[0]', p.data ->> '$.virtue.shiftCount',
            CASE WHEN p.data ->> '$.virtue' = '[]' THEN 0 END) AS pov_shifts,
        coalesce(p.data ->> '$.inventory[1]', p.data ->> '$.inventory.normal.rarities') AS rarities,
        CASE WHEN p.data ->> '$.virtue' = '[]' THEN '[0,0,0,0,0]'
             ELSE coalesce(p.data ->> '$.virtue[2]', p.data ->> '$.virtue.lockedByEgg')
        END AS locked,
        CASE WHEN p.snapshot_version < 5 AND p.data ->> '$.legendaryMap' IS NULL THEN 'null'
             ELSE (SELECT json_group_object(key, value) FROM (
                 SELECT key, value FROM json_each(p.data, '$.legendaryMap') ORDER BY key
             ))
        END AS legends
    FROM progress_snapshots p JOIN __new_player_accounts a ON a.eid = p.eid
    -- Whole-second keys keep the last observation if two saves share a second.
    WHERE NOT EXISTS (
        SELECT 1 FROM progress_snapshots newer
        WHERE newer.eid = p.eid AND newer.saved_at > p.saved_at
            AND newer.saved_at < CAST(p.saved_at AS INTEGER) + 1
    )
)
SELECT account_id, CAST(saved_at AS INTEGER), base_eb, soul_eggs, prophecy_eggs, truth_eggs,
    CAST(golden_eggs AS INTEGER), prestiges, pov_shifts,
    CASE WHEN data ->> '$.virtue' IS NOT NULL
         THEN coalesce(data ->> '$.virtue[1]', data ->> '$.virtue.resets', 0) END,
    EXISTS (SELECT 1 FROM json_each(data, '$.farms')
        WHERE coalesce(value ->> '$[0]', value ->> '$.type') = 2
          AND coalesce(value ->> '$[1]', value ->> '$.eggId') BETWEEN 1 AND 19)
    AND NOT EXISTS (SELECT 1 FROM json_each(data, '$.farms')
        WHERE coalesce(value ->> '$[1]', value ->> '$.eggId') BETWEEN 50 AND 54),
    data ->> '$.geEarned', data ->> '$.geSpent',
    CAST(round(10 * coalesce(data ->> '$.score', data ->> '$.completion.score')) AS INTEGER),
    rarities ->> '$[0]', rarities ->> '$[1]', rarities ->> '$[2]',
    locked ->> '$[0]', locked ->> '$[1]', locked ->> '$[2]', locked ->> '$[3]', locked ->> '$[4]',
    -- Start with all 11 slots absent (0xf). Preserve zero-star unlocks, and
    -- credit stars earned by mission points even if the last flight level lags.
    CASE WHEN json_type(data, '$.ships') = 'array' THEN (
        SELECT 0xfffffffffff - coalesce(sum((15 - level) << (4 * ship)), 0)
        FROM (
            SELECT ship, max(min(8, max(observed, (
                SELECT count(*) FROM thresholds t, json_each(t.stars) star
                WHERE t.ship = missions.ship AND star.value <= missions.points + 1e-8
            )))) AS level
            FROM (
                SELECT coalesce(value ->> '$[0]', value ->> '$.ship') AS ship,
                    coalesce(value ->> '$[1]', value ->> '$.level', 0) AS observed,
                    coalesce(value ->> '$[2]', value ->> '$.points', 0) AS points
                FROM json_each(data, '$.ships')
            ) missions WHERE ship BETWEEN 0 AND 10 GROUP BY ship
        )
    ) END,
    -- Match the old primary key order so the window can stream one account at a time.
    nullif(legends, lag(legends) OVER (PARTITION BY eid ORDER BY saved_at))
FROM source;
--> statement-breakpoint
DROP TABLE `progress_snapshots`;--> statement-breakpoint
DROP TABLE `player_accounts`;--> statement-breakpoint
ALTER TABLE `__new_player_accounts` RENAME TO `player_accounts`;--> statement-breakpoint
ALTER TABLE `__new_progress_snapshots` RENAME TO `progress_snapshots`;--> statement-breakpoint
CREATE INDEX `player_accounts_collection_due` ON `player_accounts` (`tracking_enabled`,`lease_until`,`next_attempt_at`,`last_collected_day`);--> statement-breakpoint
CREATE INDEX `progress_snapshots_legendaries` ON `progress_snapshots` (`account_id`,`saved_at`) WHERE "progress_snapshots"."legendaries" IS NOT NULL;
