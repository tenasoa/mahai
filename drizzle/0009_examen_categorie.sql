ALTER TABLE `examen` ADD `categorie` text DEFAULT 'national' NOT NULL;--> statement-breakpoint
-- Les examens du CNTEMAD sont des examens d'établissement.
UPDATE `examen` SET `categorie` = 'etablissement' WHERE lower(`id`) LIKE 'cntemad%' OR lower(`nom`) LIKE '%cntemad%';
