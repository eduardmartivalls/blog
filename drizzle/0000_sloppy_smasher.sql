CREATE TABLE `webmentions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`target` text NOT NULL,
	`author_name` text,
	`author_url` text,
	`author_photo` text,
	`content` text,
	`edited_content` text,
	`mention_type` text DEFAULT 'mention',
	`status` text DEFAULT 'pending',
	`revision` integer DEFAULT 1 NOT NULL,
	`received_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wm_source_target` ON `webmentions` (`source`,`target`);