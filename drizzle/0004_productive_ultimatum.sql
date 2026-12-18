-- Rebuild with foreign keys enforced. Account validation precedes history references.
CREATE TABLE `__new_contract_snapshots` (
	`eid` text NOT NULL,
	`contract_id` text NOT NULL,
	`coop_id` text NOT NULL,
	`observed_at` real NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`eid`, `contract_id`, `coop_id`, `observed_at`),
	FOREIGN KEY (`eid`) REFERENCES `player_accounts`(`eid`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "contract_snapshots_time" CHECK("__new_contract_snapshots"."observed_at" > 0),
	CONSTRAINT "contract_snapshots_identity" CHECK(length("__new_contract_snapshots"."contract_id") > 0 AND length("__new_contract_snapshots"."coop_id") > 0),
	CONSTRAINT "contract_snapshots_json" CHECK(json_valid("__new_contract_snapshots"."data"))
);
--> statement-breakpoint
INSERT INTO `__new_contract_snapshots`("eid", "contract_id", "coop_id", "observed_at", "data") SELECT "eid", "contract_id", "coop_id", "observed_at", "data" FROM `contract_snapshots`;--> statement-breakpoint
DROP TABLE `contract_snapshots`;--> statement-breakpoint
ALTER TABLE `__new_contract_snapshots` RENAME TO `contract_snapshots`;--> statement-breakpoint
CREATE TABLE `__new_progress_snapshots` (
	`eid` text NOT NULL,
	`saved_at` real NOT NULL,
	`recorded_at` integer NOT NULL,
	`base_eb` text NOT NULL,
	`soul_eggs` text NOT NULL,
	`prophecy_eggs` integer NOT NULL,
	`truth_eggs` integer NOT NULL,
	`golden_eggs` text NOT NULL,
	`prestiges` integer NOT NULL,
	`pov_shifts` integer,
	`snapshot_version` integer DEFAULT 1 NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`eid`, `saved_at`),
	FOREIGN KEY (`eid`) REFERENCES `player_accounts`(`eid`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "progress_snapshots_time" CHECK("__new_progress_snapshots"."saved_at" > 0 AND "__new_progress_snapshots"."recorded_at" >= 0),
	CONSTRAINT "progress_snapshots_counts" CHECK("__new_progress_snapshots"."prophecy_eggs" >= 0 AND "__new_progress_snapshots"."truth_eggs" >= 0 AND "__new_progress_snapshots"."prestiges" >= 0 AND ("__new_progress_snapshots"."pov_shifts" IS NULL OR "__new_progress_snapshots"."pov_shifts" >= 0)),
	CONSTRAINT "progress_snapshots_version" CHECK("__new_progress_snapshots"."snapshot_version" >= 1),
	CONSTRAINT "progress_snapshots_json" CHECK(json_valid("__new_progress_snapshots"."data"))
);
--> statement-breakpoint
INSERT INTO `__new_progress_snapshots`("eid", "saved_at", "recorded_at", "base_eb", "soul_eggs", "prophecy_eggs", "truth_eggs", "golden_eggs", "prestiges", "pov_shifts", "snapshot_version", "data") SELECT "eid", "saved_at", "recorded_at", "base_eb", "soul_eggs", "prophecy_eggs", "truth_eggs", "golden_eggs", "prestiges", "pov_shifts", "snapshot_version", "data" FROM `progress_snapshots`;--> statement-breakpoint
DROP TABLE `progress_snapshots`;--> statement-breakpoint
ALTER TABLE `__new_progress_snapshots` RENAME TO `progress_snapshots`;
