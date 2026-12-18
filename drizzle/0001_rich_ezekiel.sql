CREATE TABLE `contract_snapshots` (
	`eid` text NOT NULL,
	`contract_id` text NOT NULL,
	`coop_id` text NOT NULL,
	`observed_at` real NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`eid`, `contract_id`, `coop_id`, `observed_at`)
);
