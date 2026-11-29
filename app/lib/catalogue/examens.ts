import type { CategorieExamen } from "~/db/schema";

/**
 * Rubriques du catalogue à côté des examens nationaux, chacune une seule entrée :
 * les examens d'établissement (CNTEMAD…) réunis, et les sujets libres écrits par les
 * professeurs et contributeurs (source « contributeur »). Elles passent dans le même paramètre
 * `examen` que les examens : un identifiant d'examen n'a jamais ces valeurs (réservées).
 */
export const RUBRIQUES = {
  etablissements: "Examens des établissements",
  libres: "Sujets libres",
} as const;
export type Rubrique = keyof typeof RUBRIQUES;

export const estRubrique = (v: unknown): v is Rubrique => typeof v === "string" && Object.hasOwn(RUBRIQUES, v);

type ExamenClasse = { id: string; nom: string; categorie?: CategorieExamen };

/** Ce que l'on peut choisir dans « Examen » : chaque examen national, puis les rubriques. */
export function choixExamen(
  examens: ExamenClasse[],
  n: { examens: Record<string, number>; libres: number },
): { id: string; nom: string; n: number }[] {
  const etablissements = examens.filter((e) => e.categorie === "etablissement");
  return [
    ...examens.filter((e) => e.categorie !== "etablissement").map((e) => ({ id: e.id, nom: e.nom, n: n.examens[e.id] ?? 0 })),
    ...(etablissements.length
      ? [{ id: "etablissements", nom: RUBRIQUES.etablissements, n: etablissements.reduce((t, e) => t + (n.examens[e.id] ?? 0), 0) }]
      : []),
    { id: "libres", nom: RUBRIQUES.libres, n: n.libres },
  ];
}
