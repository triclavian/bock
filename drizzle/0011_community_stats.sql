CREATE TABLE `community_stats` (
	`id` integer PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`report` text NOT NULL,
	CONSTRAINT "community_stats_singleton" CHECK("community_stats"."id" = 1)
);
