CREATE TABLE `progress_snapshots` (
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
	PRIMARY KEY(`eid`, `saved_at`)
);
