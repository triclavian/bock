CREATE TABLE `player_accounts` (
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
	`lease_token` text
);
