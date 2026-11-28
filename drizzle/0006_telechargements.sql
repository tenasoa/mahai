CREATE TABLE `telechargement` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`user_id` text NOT NULL,
	`sujet_id` text NOT NULL,
	`cree_le` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sujet_id`) REFERENCES `sujet`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `telechargement_code_unique` ON `telechargement` (`code`);--> statement-breakpoint
CREATE INDEX `telechargement_user_id_idx` ON `telechargement` (`user_id`);--> statement-breakpoint
CREATE INDEX `telechargement_sujet_id_idx` ON `telechargement` (`sujet_id`);--> statement-breakpoint
CREATE INDEX `telechargement_cree_le_idx` ON `telechargement` (`cree_le`);