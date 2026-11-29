import type { Moderation } from "~/db/schema";

/**
 * Espace contributeur : qui peut écrire des sujets, et où en est chacun d'eux.
 * Un sujet de contributeur reste en brouillon jusqu'à ce qu'un modérateur le publie ;
 * `moderation` dit s'il attend la relecture (« soumis ») ou l'auteur (« renvoye »).
 */

/** Rôles qui écrivent des sujets dans /contribuer. */
export const AUTEURS = ["contributeur", "etablissement", "moderateur", "admin"] as const;
export const estAuteur = (role: string | null | undefined) => (AUTEURS as readonly string[]).includes(role ?? "");

/** Rôles qu'un admin donne ou retire depuis /admin/contributeurs (jamais modérateur ni admin). */
export const ROLES_CONTRIBUTION = ["eleve", "contributeur", "etablissement"] as const;
export type RoleContribution = (typeof ROLES_CONTRIBUTION)[number];
export const estRoleContribution = (v: unknown): v is RoleContribution =>
  typeof v === "string" && (ROLES_CONTRIBUTION as readonly string[]).includes(v);

export type EtatSujet = "brouillon" | "soumis" | "renvoye" | "publie";

export function etatSujet(s: { statut: string; moderation: Moderation | null }): EtatSujet {
  if (s.statut === "publie") return "publie";
  return s.moderation ?? "brouillon";
}

export const ETATS: Record<EtatSujet, { nom: string; aide: string }> = {
  brouillon: { nom: "Brouillon", aide: "Visible de toi seul. Soumets-le quand il est prêt." },
  soumis: { nom: "En relecture", aide: "Un modérateur le relit avant de le publier." },
  renvoye: { nom: "À reprendre", aide: "Le modérateur demande des changements avant de publier." },
  publie: { nom: "Publié", aide: "Visible de tous dans le catalogue." },
};

/** L'auteur ne modifie que ses brouillons et les sujets qu'on lui renvoie. */
export const modifiableParAuteur = (etat: EtatSujet) => etat === "brouillon" || etat === "renvoye";

/** Source enregistrée pour un sujet écrit dans /contribuer. */
export const sourceAuteur = (role: string | null | undefined) =>
  role === "etablissement" ? ("etablissement" as const) : ("contributeur" as const);

export const LONGUEUR_DEMANDE = { min: 20, max: 600 } as const;
export const LONGUEUR_NOTE = { min: 10, max: 2000 } as const;

/** Texte saisi, borné ; `null` s'il est trop court. */
export function texteBorne(v: FormDataEntryValue | null, borne: { min: number; max: number }): string | null {
  const t = typeof v === "string" ? v.trim().replace(/\r\n/g, "\n").slice(0, borne.max) : "";
  return t.length >= borne.min ? t : null;
}
