CREATE TABLE `rsvps` (
	`id` text PRIMARY KEY NOT NULL,
	`attend` integer NOT NULL,
	`side` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`companions` integer NOT NULL,
	`meal` integer,
	`note` text,
	`created` integer NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rsvps_created` ON `rsvps` (`created`);