/**
 * Disposition d'une figure dans le sujet : largeur (en % de la colonne de texte) et position :
 * centrée, à gauche, à droite, ou flottante avec le texte qui coule autour. Commune à tous les
 * blocs dessinés et aux images ; sur téléphone, le texte ne coule plus autour (voir app.css).
 */

export const BLOCS_DISPOSABLES = [
  "image",
  "schema",
  "diagramme",
  "chronogramme",
  "graphique",
  "geometrie",
  "probabilites",
  "optique",
  "nuage",
  "niveaux",
  "ordonnancement",
  "graphe",
  "frise",
  "statistique",
  "carte",
  "molecule",
  "arbre",
  "documentNumerote",
] as const;

const DISPOSABLES = new Set<string>(BLOCS_DISPOSABLES);
export const estDisposable = (type: string | undefined) => type !== undefined && DISPOSABLES.has(type);

export type Position = "centre" | "gauche" | "droite" | "texte-gauche" | "texte-droite";
export const POSITIONS: { id: Position; nom: string; court: string }[] = [
  { id: "centre", nom: "Centrée", court: "Centrée" },
  { id: "gauche", nom: "À gauche", court: "À gauche" },
  { id: "droite", nom: "À droite", court: "À droite" },
  { id: "texte-gauche", nom: "À gauche, texte autour", court: "Texte autour" },
  { id: "texte-droite", nom: "À droite, texte autour", court: "Texte autour" },
];

export type MiseEnPage = {
  /** Largeur en % de la colonne (null : taille naturelle de la figure). */
  taille: number | null;
  position: Position;
};

export const LIMITES_TAILLE = { min: 20, max: 100 } as const;
/** Largeur prise par une figure placée sur le côté quand aucune taille n'est choisie. */
export const TAILLE_COTE = 50;

export function normaliserMiseEnPage(a: Record<string, unknown> | undefined | null): MiseEnPage {
  const t = typeof a?.taille === "number" ? a.taille : typeof a?.taille === "string" ? Number(a.taille) : NaN;
  const position = POSITIONS.some((p) => p.id === a?.position) ? (a!.position as Position) : "centre";
  return {
    taille: Number.isFinite(t) ? Math.round(Math.max(LIMITES_TAILLE.min, Math.min(LIMITES_TAILLE.max, t))) : null,
    position,
  };
}

/** Vrai si la figure n'est pas simplement centrée à sa taille naturelle. */
export const estDisposee = (m: MiseEnPage) => m.taille !== null || m.position !== "centre";

/** Attributs à garder dans le document : seulement ceux qui changent quelque chose. */
export function attrsMiseEnPage(a: Record<string, unknown> | undefined | null): Partial<MiseEnPage> {
  const m = normaliserMiseEnPage(a);
  return {
    ...(m.taille !== null ? { taille: m.taille } : {}),
    ...(m.position !== "centre" ? { position: m.position } : {}),
  };
}

/** Résumé pour le bouton de l'éditeur : « Centrée », « À droite · 40 % ». */
export function resumeMiseEnPage(m: MiseEnPage): string {
  const p = POSITIONS.find((x) => x.id === m.position)!;
  const cote = m.position === "texte-gauche" ? " à gauche" : m.position === "texte-droite" ? " à droite" : "";
  const taille = m.taille ?? (m.position === "centre" ? null : TAILLE_COTE);
  return `${p.court}${cote}${taille !== null ? ` · ${taille} %` : ""}`;
}
