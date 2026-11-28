-- Les sujets du CNTEMAD sont des sujets d'établissement, pas des sujets officiels nationaux.
UPDATE `sujet` SET `source` = 'etablissement'
WHERE `examen_id` IN (SELECT `id` FROM `examen` WHERE lower(`id`) LIKE 'cntemad%' OR lower(`nom`) LIKE '%cntemad%');
