CREATE TABLE `demande_contributeur` (
	`user_id` text PRIMARY KEY NOT NULL,
	`message` text NOT NULL,
	`cree_le` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `sujet` ADD `moderation` text;--> statement-breakpoint
ALTER TABLE `sujet` ADD `note_moderation` text;--> statement-breakpoint
ALTER TABLE `sujet` ADD `soumis_le` integer;--> statement-breakpoint
CREATE INDEX `sujet_auteur_id_idx` ON `sujet` (`auteur_id`);--> statement-breakpoint
CREATE INDEX `sujet_moderation_idx` ON `sujet` (`moderation`);