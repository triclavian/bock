DROP INDEX `player_accounts_collection_due`;--> statement-breakpoint
CREATE INDEX `player_accounts_collection_due` ON `player_accounts` (`tracking_enabled`,`lease_until`,`next_attempt_at`,`last_collected_day`);--> statement-breakpoint
UPDATE `progress_snapshots` SET `chart` = NULL WHERE `chart` IS NOT NULL;
