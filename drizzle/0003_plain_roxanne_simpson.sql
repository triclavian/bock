-- Rebuild with foreign keys enforced. Account validation precedes history references.
CREATE TABLE `__new_player_accounts` (
	`eid` text PRIMARY KEY NOT NULL,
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
INSERT INTO `__new_player_accounts`("eid", "tracking_enabled", "community_contracts", "created_at", "updated_at", "last_seen_at", "last_collected_at", "last_collected_day", "next_attempt_at", "lease_until", "lease_token") SELECT "eid", "tracking_enabled", "community_contracts", "created_at", "updated_at", "last_seen_at", "last_collected_at", "last_collected_day", "next_attempt_at", "lease_until", "lease_token" FROM `player_accounts`;--> statement-breakpoint
DROP TABLE `player_accounts`;--> statement-breakpoint
ALTER TABLE `__new_player_accounts` RENAME TO `player_accounts`;--> statement-breakpoint
CREATE INDEX `player_accounts_collection_due` ON `player_accounts` (`tracking_enabled`,`last_collected_day`,`next_attempt_at`,`lease_until`);
