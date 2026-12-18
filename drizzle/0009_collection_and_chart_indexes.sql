DROP INDEX `player_accounts_collection_due`;--> statement-breakpoint
CREATE INDEX `player_accounts_collection_due` ON `player_accounts` (`tracking_enabled`,`lease_until`,`next_attempt_at`,`last_collected_day`);--> statement-breakpoint
CREATE INDEX `progress_legacy_charts` ON `progress_snapshots` (`eid`,`saved_at`) WHERE json_extract(chart,'$.v') IS NOT 2;