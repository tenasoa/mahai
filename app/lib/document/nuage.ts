/**
 * Nuage de points (statistique à deux variables) : les points (xᵢ ; yᵢ) d'une série double, le
 * point moyen G et, en option, une droite d'ajustement par la méthode de Mayer (G₁, G₂ : points
 * moyens des deux groupes) ou des moindres carrés (droite de régression de y en x). Les calculs
 * servent au dessin et au corrigé (moyennes, variances, covariance, coefficient de corrélation).
 */

export type Ajustement = "aucun" | "mayer" | "moindres-carres";
export type PointNuage = { x: number; y: number };
export type Nuage = {
  points: PointNuage[];
  /** Noms des axes : « x (années) », « y (milliers) ». */
  nomX: string;
  nomY: string;
  ajustement: Ajustement;
  /** Mayer : nombre de points du premier groupe, dans l'ordre du tableau (0 : la moitié). */
  coupure: number;
  /** Point moyen G (et G₁, G₂ avec Mayer). */
  pointMoyen: boolean;
  /** Équation de la droite écrite sur le dessin. */
  equation: boolean;
  /** Abscisse où lire une estimation sur la droite (traits de lecture en pointillés). */
  lecture: number | null;
  /** Origine du repère imposée par l'énoncé (« on prendra pour origine le point (2000 ; 50) »). */
  origineX: number | null;
  origineY: number | null;
  /** Pas des graduations (0 : automatique). */
  pasX: number;
  pasY: number;
  grille: boolean;
  alt: string;
};

export const LIMITES_NUAGE = { points: 60, valeur: 1e7, texte: 40, graduations: 40 } as const;

export const NUAGE_DEFAUT: Nuage = {
  points: [
    { x: 1, y: 12 },
    { x: 2, y: 15 },
    { x: 3, y: 19 },
    { x: 4, y: 21 },
    { x: 5, y: 25 },
    { x: 6, y: 28 },
  ],
  nomX: "x",
  nomY: "y",
  ajustement: "aucun",
  coupure: 0,
  pointMoyen: true,
  equation: false,
  lecture: null,
  origineX: null,
  origineY: null,
  pasX: 0,
  pasY: 0,
  grille: true,
  alt: "",
};

const AJUSTEMENTS: Ajustement[] = ["aucun", "mayer", "moindres-carres"];

const lireNombre = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".").replace("−", "-")) : NaN;
  return Number.isFinite(n) ? Math.max(-LIMITES_NUAGE.valeur, Math.min(LIMITES_NUAGE.valeur, n)) : null;
};
const texte = (v: unknown) => (typeof v === "string" ? v.slice(0, LIMITES_NUAGE.texte) : "");

/** Valeurs vérifiées (nettoyage serveur et lecture dans l'éditeur). */
export function normaliserNuage(a: Record<string, unknown> | undefined | null): Nuage {
  const points = (Array.isArray(a?.points) ? a.points : []).slice(0, LIMITES_NUAGE.points).flatMap((p): PointNuage[] => {
    if (!p || typeof p !== "object") return [];
    const o = p as Record<string, unknown>;
    const x = lireNombre(o.x);
    const y = lireNombre(o.y);
    return x === null || y === null ? [] : [{ x, y }];
  });
  const pas = (v: unknown) => Math.max(0, lireNombre(v) ?? 0);
  const coupure = Math.round(lireNombre(a?.coupure) ?? 0);
  return {
    points,
    nomX: texte(a?.nomX),
    nomY: texte(a?.nomY),
    ajustement: AJUSTEMENTS.includes(a?.ajustement as Ajustement) ? (a!.ajustement as Ajustement) : "aucun",
    coupure: coupure > 0 && coupure < points.length ? coupure : 0,
    pointMoyen: a?.pointMoyen !== false,
    equation: a?.equation === true,
    lecture: lireNombre(a?.lecture),
    origineX: lireNombre(a?.origineX),
    origineY: lireNombre(a?.origineY),
    pasX: pas(a?.pasX),
    pasY: pas(a?.pasY),
    grille: a?.grille !== false,
    alt: typeof a?.alt === "string" ? a.alt.slice(0, 300) : "",
  };
}

/* ---------- Calculs ---------- */

const moyenne = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

export const pointMoyen = (pts: PointNuage[]): PointNuage => ({ x: moyenne(pts.map((p) => p.x)), y: moyenne(pts.map((p) => p.y)) });

/** Droite y = ax + b. */
export type Droite = { a: number; b: number };

export type Calculs = {
  n: number;
  G: PointNuage;
  /** Variances et covariance (divisées par n, comme au lycée). */
  vx: number;
  vy: number;
  cov: number;
  /** Coefficient de corrélation linéaire (null si une variance est nulle). */
  r: number | null;
  /** Mayer : les deux groupes et leurs points moyens. */
  mayer: { k: number; G1: PointNuage; G2: PointNuage } | null;
  droite: Droite | null;
};

/** Premier groupe de Mayer : les `coupure` premiers points, sinon la moitié (arrondie à l'entier inférieur). */
export const tailleGroupe1 = (n: number, coupure: number) => (coupure > 0 && coupure < n ? coupure : Math.floor(n / 2));

export function calculer(o: Nuage): Calculs | null {
  const pts = o.points;
  const n = pts.length;
  if (n === 0) return null;
  const G = pointMoyen(pts);
  const vx = moyenne(pts.map((p) => (p.x - G.x) ** 2));
  const vy = moyenne(pts.map((p) => (p.y - G.y) ** 2));
  const cov = moyenne(pts.map((p) => (p.x - G.x) * (p.y - G.y)));
  const r = vx > 1e-12 && vy > 1e-12 ? cov / Math.sqrt(vx * vy) : null;

  let mayer: Calculs["mayer"] = null;
  let droite: Droite | null = null;
  if (o.ajustement === "mayer" && n >= 2) {
    const k = tailleGroupe1(n, o.coupure);
    const G1 = pointMoyen(pts.slice(0, k));
    const G2 = pointMoyen(pts.slice(k));
    mayer = { k, G1, G2 };
    if (Math.abs(G2.x - G1.x) > 1e-12) {
      const a = (G2.y - G1.y) / (G2.x - G1.x);
      droite = { a, b: G1.y - a * G1.x };
    }
  } else if (o.ajustement === "moindres-carres" && vx > 1e-12) {
    const a = cov / vx;
    droite = { a, b: G.y - a * G.x };
  }
  return { n, G, vx, vy, cov, r, mayer, droite };
}

/* ---------- Écriture ---------- */

/** Nombre à la française, arrondi à `decimales` : 1,25 ; −3. */
export function nombreFr(n: number, decimales = 3): string {
  const f = 10 ** decimales;
  const v = Math.round(n * f) / f;
  return String(Object.is(v, -0) ? 0 : v).replace(".", ",").replace("-", "−");
}

/** « y = 1,25x + 3,4 » ; « y = −2x », « y = 5 ». */
export function equationDroite(d: Droite, decimales = 3): string {
  const a = nombreFr(d.a, decimales);
  const b = Math.round(d.b * 10 ** decimales);
  const partA = a === "0" ? "" : a === "1" ? "x" : a === "−1" ? "−x" : `${a}x`;
  if (!partA) return `y = ${nombreFr(d.b, decimales)}`;
  if (b === 0) return `y = ${partA}`;
  return `y = ${partA} ${d.b < 0 ? "−" : "+"} ${nombreFr(Math.abs(d.b), decimales)}`;
}

/** Valeurs séparées par des espaces ou des points-virgules ; virgule ou point décimal. */
export function lireSerie(s: string): { valeurs: number[]; erreur: string | null } {
  const morceaux = s.split(/[\s;]+/).filter(Boolean);
  const valeurs: number[] = [];
  for (const m of morceaux) {
    const v = Number(m.replace(",", ".").replace("−", "-"));
    if (!Number.isFinite(v)) return { valeurs, erreur: `« ${m} » n'est pas un nombre.` };
    valeurs.push(v);
  }
  return { valeurs, erreur: null };
}

export const ecrireSerie = (v: number[]) => v.map((x) => nombreFr(x, 6)).join(" ").replace(/−/g, "-");

/* ---------- Fenêtre du dessin ---------- */

/** Pas « rond » (1, 2, 2,5 ou 5 × 10ⁿ) pour environ `cible` graduations sur l'étendue. */
export function pasRond(etendue: number, cible = 6): number {
  if (!(etendue > 0)) return 1;
  const brut = etendue / cible;
  const p = 10 ** Math.floor(Math.log10(brut));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= brut) ?? 10 * p;
}

export type Fenetre = { xmin: number; xmax: number; ymin: number; ymax: number; pasX: number; pasY: number };

function axe(valeurs: number[], origine: number | null, pasImpose: number): [number, number, number] {
  let min = Math.min(...valeurs);
  let max = Math.max(...valeurs);
  if (origine !== null) min = Math.min(min, origine);
  if (max - min < 1e-9) {
    min -= 1;
    max += 1;
  }
  let pas = pasImpose > 0 ? pasImpose : pasRond(max - min);
  // Pas trop fin pour la taille du dessin : on le grossit.
  while ((max - min) / pas > LIMITES_NUAGE.graduations) pas *= 2;
  let bas = origine ?? Math.floor(min / pas) * pas;
  // Les points ne collent pas à l'axe ; on ne descend pas sous zéro pour des valeurs positives.
  if (origine === null && bas === min && min !== 0) bas -= pas;
  if (origine === null && bas < 0 && min >= 0) bas = 0;
  let haut = bas + Math.ceil((max - bas) / pas - 1e-9) * pas;
  if (haut - max < pas * 0.3) haut += pas;
  return [bas, haut, pas];
}

/** Cadre du dessin : tous les points, les points moyens et la lecture d'estimation. */
export function fenetre(o: Nuage, c: Calculs | null): Fenetre {
  const xs = o.points.map((p) => p.x);
  const ys = o.points.map((p) => p.y);
  if (c?.droite && o.lecture !== null) {
    xs.push(o.lecture);
    ys.push(c.droite.a * o.lecture + c.droite.b);
  }
  if (!xs.length) {
    xs.push(0, 10);
    ys.push(0, 10);
  }
  const [xmin, xmax, pasX] = axe(xs, o.origineX, o.pasX);
  const [ymin, ymax, pasY] = axe(ys, o.origineY, o.pasY);
  return { xmin, xmax, ymin, ymax, pasX, pasY };
}

/** Texte pour la recherche et le résumé. */
export function texteNuage(o: Nuage): string {
  const c = calculer(o);
  const morceaux = ["Nuage de points", o.nomX, o.nomY, `${o.points.length} points`];
  if (c?.droite) morceaux.push(o.ajustement === "mayer" ? "droite de Mayer" : "droite des moindres carrés", equationDroite(c.droite));
  return morceaux.filter(Boolean).join(" ");
}
