/**
 * Diagramme des niveaux d'énergie d'un atome (physique) : niveaux En (en eV), transitions
 * fléchées (émission vers le bas, absorption vers le haut) et, pour le corrigé, l'énergie du
 * photon, sa longueur d'onde λ = hc / ΔE et sa fréquence, avec les constantes de l'énoncé.
 */

export type Niveau = { nom: string; energie: number };
/** Transition d'un niveau à un autre, repérés par leur indice dans la liste. */
export type Transition = { de: number; vers: number; texte: string };
/** Proportionnelle : hauteurs à l'échelle des énergies ; régulière : niveaux également espacés. */
export type Echelle = "proportionnelle" | "reguliere";

export type Niveaux = {
  niveaux: Niveau[];
  transitions: Transition[];
  echelle: Echelle;
  /** Valeur de l'énergie écrite à gauche de chaque niveau. */
  energies: boolean;
  /** Longueur d'onde calculée écrite sur les flèches sans texte. */
  longueurs: boolean;
  /** Constantes de l'énoncé : h (J·s), c (m/s), 1 eV en joules. */
  h: number;
  c: number;
  ev: number;
  alt: string;
};

export const LIMITES_NIVEAUX = { niveaux: 12, transitions: 15, texte: 30, energie: 1e6 } as const;

/** Constantes les plus souvent données dans les sujets. */
export const CONSTANTES = { h: 6.62e-34, c: 3e8, ev: 1.6e-19 } as const;

/** Atome d'hydrogène : En = −13,6 / n² (arrondi au centième), n = 1 à 6, puis l'état ionisé. */
export const niveauxHydrogene = (): Niveau[] => [
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ nom: `n = ${n}`, energie: Math.round((-13.6 / (n * n)) * 100) / 100 })),
  { nom: "n = ∞", energie: 0 },
];

export const NIVEAUX_DEFAUT: Niveaux = {
  niveaux: niveauxHydrogene(),
  transitions: [{ de: 2, vers: 1, texte: "" }],
  echelle: "proportionnelle",
  energies: true,
  longueurs: true,
  ...CONSTANTES,
  alt: "",
};

const ECHELLES: Echelle[] = ["proportionnelle", "reguliere"];

const lireNombre = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".").replace("−", "-")) : NaN;
  return Number.isFinite(n) ? n : null;
};
const texte = (v: unknown) => (typeof v === "string" ? v.slice(0, LIMITES_NIVEAUX.texte) : "");
const constante = (v: unknown, defaut: number) => {
  const n = lireNombre(v);
  return n !== null && n > 0 ? n : defaut;
};

/** Valeurs vérifiées (nettoyage serveur et lecture dans l'éditeur). */
export function normaliserNiveaux(a: Record<string, unknown> | undefined | null): Niveaux {
  const niveaux = (Array.isArray(a?.niveaux) ? a.niveaux : []).slice(0, LIMITES_NIVEAUX.niveaux).flatMap((n): Niveau[] => {
    if (!n || typeof n !== "object") return [];
    const o = n as Record<string, unknown>;
    const e = lireNombre(o.energie);
    if (e === null) return [];
    return [{ nom: texte(o.nom), energie: Math.max(-LIMITES_NIVEAUX.energie, Math.min(LIMITES_NIVEAUX.energie, e)) }];
  });
  const indice = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < niveaux.length ? v : null);
  const transitions = (Array.isArray(a?.transitions) ? a.transitions : []).slice(0, LIMITES_NIVEAUX.transitions).flatMap((t): Transition[] => {
    if (!t || typeof t !== "object") return [];
    const o = t as Record<string, unknown>;
    const de = indice(o.de);
    const vers = indice(o.vers);
    return de === null || vers === null || de === vers ? [] : [{ de, vers, texte: texte(o.texte) }];
  });
  return {
    niveaux,
    transitions,
    echelle: ECHELLES.includes(a?.echelle as Echelle) ? (a!.echelle as Echelle) : "proportionnelle",
    energies: a?.energies !== false,
    longueurs: a?.longueurs !== false,
    h: constante(a?.h, CONSTANTES.h),
    c: constante(a?.c, CONSTANTES.c),
    ev: constante(a?.ev, CONSTANTES.ev),
    alt: typeof a?.alt === "string" ? a.alt.slice(0, 300) : "",
  };
}

/** Retire un niveau et renumérote les transitions (celles qui le touchaient disparaissent). */
export function retirerNiveau(o: Niveaux, i: number): Niveaux {
  const decale = (k: number) => (k > i ? k - 1 : k);
  return {
    ...o,
    niveaux: o.niveaux.filter((_, k) => k !== i),
    transitions: o.transitions.filter((t) => t.de !== i && t.vers !== i).map((t) => ({ ...t, de: decale(t.de), vers: decale(t.vers) })),
  };
}

/* ---------- Calculs ---------- */

export type Photon = {
  emission: boolean;
  /** Énergie du photon : |ΔE| en eV et en joules. */
  ev: number;
  joules: number;
  /** Longueur d'onde en mètres et fréquence en hertz (null si ΔE = 0). */
  lambda: number | null;
  frequence: number;
  domaine: "UV" | "visible" | "IR" | null;
};

export function photon(o: Niveaux, t: Transition): Photon {
  const de = o.niveaux[t.de]!.energie;
  const vers = o.niveaux[t.vers]!.energie;
  const ev = Math.abs(de - vers);
  const joules = ev * o.ev;
  const lambda = joules > 0 ? (o.h * o.c) / joules : null;
  const nm = lambda === null ? null : lambda * 1e9;
  return {
    emission: vers < de,
    ev,
    joules,
    lambda,
    frequence: joules / o.h,
    domaine: nm === null ? null : nm < 400 ? "UV" : nm <= 800 ? "visible" : "IR",
  };
}

/* ---------- Écriture ---------- */

/** Nombre à la française, arrondi à `decimales` : 1,51 ; −13,6. */
export function nombreFr(n: number, decimales = 2): string {
  const f = 10 ** decimales;
  const v = Math.round(n * f) / f;
  return String(Object.is(v, -0) ? 0 : v).replace(".", ",").replace("-", "−");
}

const EXPOSANTS: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };

/** Écriture scientifique à `chiffres` chiffres significatifs : 3,03·10⁻¹⁹. */
export function scientifique(n: number, chiffres = 3): string {
  if (n === 0 || !Number.isFinite(n)) return "0";
  let p = Math.floor(Math.log10(Math.abs(n)));
  let m = Number((n / 10 ** p).toPrecision(chiffres));
  if (Math.abs(m) >= 10) {
    m /= 10;
    p += 1;
  }
  const mantisse = String(m).replace(".", ",").replace("-", "−");
  if (p === 0) return mantisse;
  return `${mantisse}·10${String(p).split("").map((c) => EXPOSANTS[c]).join("")}`;
}

/** Longueur d'onde lisible : en nm (entier, ou une décimale sous 100 nm). */
export function longueurOnde(lambda: number): string {
  const nm = lambda * 1e9;
  return `${nombreFr(nm, nm < 100 ? 1 : 0)} nm`;
}

/** Morceaux d'un nom avec indices et exposants : « E_1 », « E_{12} », « 10^{-3} ». */
export type Morceau = { t: string; pos: "normal" | "indice" | "exposant" };
export function morceaux(s: string): Morceau[] {
  const r: Morceau[] = [];
  const re = /([_^])(\{([^}]*)\}|(.))/g;
  let i = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > i) r.push({ t: s.slice(i, m.index), pos: "normal" });
    r.push({ t: m[3] ?? m[4] ?? "", pos: m[1] === "_" ? "indice" : "exposant" });
    i = m.index + m[0].length;
  }
  if (i < s.length) r.push({ t: s.slice(i), pos: "normal" });
  return r.filter((x) => x.t);
}

/** Nom sans les marques d'indice, pour le texte brut et les listes. */
export const nomSimple = (s: string) => morceaux(s).map((m) => m.t).join("");

/** Texte de la flèche : celui saisi, sinon la longueur d'onde si l'option est cochée. */
export function texteFleche(o: Niveaux, t: Transition): string {
  if (t.texte) return t.texte;
  if (!o.longueurs) return "";
  const p = photon(o, t);
  return p.lambda === null ? "" : longueurOnde(p.lambda);
}

/* ---------- Placement ---------- */

/**
 * Écarte des étiquettes trop proches (positions triées gardées dans leur ordre) pour qu'aucune
 * ne soit à moins de `ecart` de la suivante, en restant au plus près des positions voulues.
 */
export function espacer(positions: number[], ecart: number): number[] {
  const ordre = positions.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  // Groupes fusionnés tant qu'ils se chevauchent, chacun centré sur la moyenne de ses positions.
  type Groupe = { debut: number; membres: { y: number; i: number }[] };
  const groupes: Groupe[] = [];
  for (const e of ordre) {
    groupes.push({ debut: e.y, membres: [e] });
    for (;;) {
      const g = groupes[groupes.length - 1]!;
      const moyenne = g.membres.reduce((s, m, k) => s + m.y - k * ecart, 0) / g.membres.length;
      g.debut = moyenne;
      const p = groupes[groupes.length - 2];
      if (!p || p.debut + p.membres.length * ecart <= g.debut) break;
      p.membres.push(...g.membres);
      groupes.pop();
    }
  }
  const r = new Array<number>(positions.length);
  for (const g of groupes) g.membres.forEach((m, k) => (r[m.i] = g.debut + k * ecart));
  return r;
}

/** Texte pour la recherche et le résumé. */
export function texteNiveaux(o: Niveaux): string {
  const niveaux = o.niveaux.map((n) => `${nomSimple(n.nom)} ${nombreFr(n.energie)} eV`);
  return ["Niveaux d'énergie", ...niveaux, ...o.transitions.map((t) => t.texte)].filter(Boolean).join(" ");
}
