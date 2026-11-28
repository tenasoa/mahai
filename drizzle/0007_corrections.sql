CREATE TABLE `correction` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`sujet_id` text NOT NULL,
	`serie_id` text,
	`statut` text DEFAULT 'en_attente' NOT NULL,
	`pages` text NOT NULL,
	`transcription` text,
	`resultat` text,
	`erreur` text,
	`cree_le` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`modifie_le` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sujet_id`) REFERENCES `sujet`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "correction_statut_check" CHECK("correction"."statut" in ('en_attente', 'lecture', 'correction', 'terminee', 'echec'))
);
--> statement-breakpoint
CREATE INDEX `correction_user_id_cree_le_idx` ON `correction` (`user_id`,`cree_le`);--> statement-breakpoint
CREATE INDEX `correction_cree_le_idx` ON `correction` (`cree_le`);