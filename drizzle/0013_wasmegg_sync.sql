CREATE TABLE `wasmegg_sync` (
	`id` integer PRIMARY KEY NOT NULL,
	`last_tick` integer NOT NULL,
	`target` text,
	`run_id` integer,
	`started_at` integer,
	`attempts` integer DEFAULT 0 NOT NULL,
	`succeeded` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "wasmegg_sync_singleton" CHECK("wasmegg_sync"."id" = 1)
);
