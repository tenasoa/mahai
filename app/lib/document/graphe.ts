/**
 * Graphe (théorie des graphes) : sommets, arêtes ou arcs, poids facultatifs. Pour le corrigé :
 * degrés, matrice d'adjacence, chaîne ou cycle eulérien, plus court chemin (Dijkstra),
 * coloration gloutonne (Welsh-Powell).
 */

export type Sommet = { nom: string; x: number; y: number };
export type Arete = { de: number; vers: number; poids: number | null };
export type DispositionGraphe = "cercle" | "libre";
export type Graphe = {
  sommets: Sommet[];
  aretes: Arete[];
  oriente: boolean;
  /** Sommets en cercle, ou placés aux coordonnées x, y (de 0 à 10). */
  disposition: DispositionGraphe;
  /** Plus court chemin à surligner, ou null. */
  chemin: { de: number; vers: number } | null;
  alt: string;
};

export const LIMITES_GRAPHE = { sommets: 16, aretes: 40, nom: 8, coordonnee: 10, poids: 1e6 } as const;

/** Graphe de départ : un carré et sa diagonale (structure à remplacer par celle de l'énoncé). */
export const GRAPHE_DEFAUT: Graphe = {
  sommets: [
    { nom: "A", x: 1, y: 8 },
    { nom: "B", x: 8, y: 8 },
    { nom: "C", x: 8, y: 2 },
    { nom: "D", x: 1, y: 2 },
  ],
  aretes: [
    { de: 0, vers: 1, poids: null },
    { de: 1, vers: 2, poids: null },
    { de: 2, vers: 3, poids: null },
    { de: 3, vers: 0, poids: null },
    { de: 0, vers: 2, poids: null },
  ],
  oriente: false,
  disposition: "cercle",
  chemin: null,
  alt: "",
};

const chaine = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const borne = (v: unknown, min: number, max: number, defaut: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut;

export function normaliserGraphe(a: Record<string, unknown> | undefined | null): Graphe {
  const sommets = (Array.isArray(a?.sommets) ? a.sommets : []).slice(0, LIMITES_GRAPHE.sommets).flatMap((s, i): Sommet[] => {
    if (!s || typeof s !== "object") return [];
    const o = s as Record<string, unknown>;
    return [
      {
        nom: chaine(o.nom, LIMITES_GRAPHE.nom).trim() || String.fromCharCode(65 + (i % 26)),
        x: borne(o.x, 0, LIMITES_GRAPHE.coordonnee, 5),
        y: borne(o.y, 0, LIMITES_GRAPHE.coordonnee, 5),
      },
    ];
  });
  const n = sommets.length;
  const indice = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : null);
  const aretes = (Array.isArray(a?.aretes) ? a.aretes : []).slice(0, LIMITES_GRAPHE.aretes).flatMap((x): Arete[] => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    const de = indice(o.de);
    const vers = indice(o.vers);
    if (de === null || vers === null) return [];
    const poids = typeof o.poids === "number" && Number.isFinite(o.poids) ? borne(o.poids, -LIMITES_GRAPHE.poids, LIMITES_GRAPHE.poids, 0) : null;
    return [{ de, vers, poids }];
  });
  const c = a?.chemin as Record<string, unknown> | null | undefined;
  const cde = indice(c?.de);
  const cvers = indice(c?.vers);
  return {
    sommets,
    aretes,
    oriente: a?.oriente === true,
    disposition: a?.disposition === "libre" ? "libre" : "cercle",
    chemin: cde !== null && cvers !== null && cde !== cvers ? { de: cde, vers: cvers } : null,
    alt: chaine(a?.alt, 300),
  };
}

/** Retire un sommet, ses arêtes, et renumérote les autres. */
export function retirerSommet(g: Graphe, i: number): Graphe {
  const decale = (k: number) => (k > i ? k - 1 : k);
  return {
    ...g,
    sommets: g.sommets.filter((_, k) => k !== i),
    aretes: g.aretes.filter((x) => x.de !== i && x.vers !== i).map((x) => ({ ...x, de: decale(x.de), vers: decale(x.vers) })),
    chemin: g.chemin && g.chemin.de !== i && g.chemin.vers !== i ? { de: decale(g.chemin.de), vers: decale(g.chemin.vers) } : null,
  };
}

export const estPondere = (g: Graphe) => g.aretes.some((x) => x.poids !== null);

/* ---------- Propriétés ---------- */

/** Degré de chaque sommet (une boucle compte deux fois) ; en orienté, degrés entrant et sortant. */
export function degres(g: Graphe): { degre: number; entrant: number; sortant: number }[] {
  const r = g.sommets.map(() => ({ degre: 0, entrant: 0, sortant: 0 }));
  for (const x of g.aretes) {
    r[x.de]!.degre++;
    r[x.vers]!.degre++;
    r[x.de]!.sortant++;
    r[x.vers]!.entrant++;
  }
  return r;
}

/** Matrice d'adjacence : nombre d'arêtes (ou d'arcs) de i vers j. */
export function matrice(g: Graphe): number[][] {
  const m = g.sommets.map(() => g.sommets.map(() => 0));
  for (const x of g.aretes) {
    m[x.de]![x.vers]!++;
    if (!g.oriente && x.de !== x.vers) m[x.vers]![x.de]!++;
  }
  return m;
}

/** Connexe (sans tenir compte du sens) en ne regardant que les sommets qui ont au moins une arête. */
export function connexe(g: Graphe): boolean {
  const voisins = g.sommets.map(() => [] as number[]);
  for (const x of g.aretes) {
    voisins[x.de]!.push(x.vers);
    voisins[x.vers]!.push(x.de);
  }
  const utiles = g.sommets.map((_, i) => i).filter((i) => voisins[i]!.length);
  if (utiles.length <= 1) return true;
  const vus = new Set([utiles[0]!]);
  const pile = [utiles[0]!];
  while (pile.length) for (const v of voisins[pile.pop()!]!) if (!vus.has(v)) vus.add(v), pile.push(v);
  return utiles.every((i) => vus.has(i));
}

export type Euler = { genre: "cycle" | "chaine" | "aucun"; extremites: number[]; raison: string };

/** Théorème d'Euler (graphe non orienté) : nombre de sommets de degré impair. */
export function euler(g: Graphe): Euler {
  if (!g.aretes.length) return { genre: "aucun", extremites: [], raison: "aucune arête" };
  if (!connexe(g)) return { genre: "aucun", extremites: [], raison: "le graphe n'est pas connexe" };
  const impairs = degres(g)
    .map((d, i) => (d.degre % 2 ? i : -1))
    .filter((i) => i >= 0);
  if (impairs.length === 0) return { genre: "cycle", extremites: [], raison: "connexe, tous les degrés sont pairs" };
  if (impairs.length === 2) return { genre: "chaine", extremites: impairs, raison: "connexe, exactement deux sommets de degré impair" };
  return { genre: "aucun", extremites: impairs, raison: `${impairs.length} sommets de degré impair` };
}

export type PlusCourt = { longueur: number; sommets: number[]; aretes: number[] };

/** Dijkstra (poids absents = 1). Null si pas de chemin ; erreur si un poids est négatif. */
export function plusCourtChemin(g: Graphe, de: number, vers: number): PlusCourt | null | "negatif" {
  if (g.aretes.some((x) => (x.poids ?? 1) < 0)) return "negatif";
  const n = g.sommets.length;
  const dist = Array<number>(n).fill(Infinity);
  const pred = Array<{ s: number; a: number } | null>(n).fill(null);
  const fait = Array<boolean>(n).fill(false);
  dist[de] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!fait[i] && dist[i]! < Infinity && (u < 0 || dist[i]! < dist[u]!)) u = i;
    if (u < 0 || u === vers) break;
    fait[u] = true;
    g.aretes.forEach((x, k) => {
      const w = x.poids ?? 1;
      const sorties: [number, number][] = [];
      if (x.de === u) sorties.push([x.vers, w]);
      if (!g.oriente && x.vers === u) sorties.push([x.de, w]);
      for (const [v, p] of sorties) {
        if (dist[u]! + p < dist[v]!) {
          dist[v] = dist[u]! + p;
          pred[v] = { s: u, a: k };
        }
      }
    });
  }
  if (dist[vers] === Infinity) return null;
  const sommets = [vers];
  const aretes: number[] = [];
  for (let c = vers; pred[c]; c = pred[c]!.s) {
    aretes.unshift(pred[c]!.a);
    sommets.unshift(pred[c]!.s);
  }
  return { longueur: dist[vers]!, sommets, aretes };
}

/** Coloration de Welsh-Powell (degrés décroissants) : couleur de chaque sommet, à partir de 0. */
export function coloration(g: Graphe): number[] {
  const d = degres(g);
  const voisins = g.sommets.map(() => new Set<number>());
  for (const x of g.aretes) {
    voisins[x.de]!.add(x.vers);
    voisins[x.vers]!.add(x.de);
  }
  const ordre = g.sommets.map((_, i) => i).sort((a, b) => d[b]!.degre - d[a]!.degre || a - b);
  const couleur = g.sommets.map(() => -1);
  for (let c = 0; couleur.includes(-1); c++) {
    for (const i of ordre) {
      if (couleur[i] !== -1) continue;
      if ([...voisins[i]!].some((v) => v !== i && couleur[v] === c)) continue;
      couleur[i] = c;
    }
  }
  return couleur;
}

/* ---------- Disposition ---------- */

/** Positions en fraction (0 à 1, y vers le bas) : cercle depuis le haut, ou coordonnées saisies. */
export function positions(g: Graphe): { x: number; y: number }[] {
  if (g.disposition === "libre") {
    return g.sommets.map((s) => ({ x: s.x / LIMITES_GRAPHE.coordonnee, y: 1 - s.y / LIMITES_GRAPHE.coordonnee }));
  }
  const n = g.sommets.length;
  return g.sommets.map((_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, n) + (n === 4 ? Math.PI / 4 : 0);
    return { x: 0.5 + 0.5 * Math.cos(angle), y: 0.5 + 0.5 * Math.sin(angle) };
  });
}

export function nombreGraphe(n: number): string {
  return String(Math.round(n * 1000) / 1000)
    .replace(".", ",")
    .replace("-", "−");
}

export function texteGraphe(g: Graphe): string {
  const nom = (i: number) => g.sommets[i]?.nom ?? "";
  return [
    g.oriente ? "Graphe orienté" : "Graphe",
    g.sommets.map((s) => s.nom).join(" "),
    ...g.aretes.map((x) => `${nom(x.de)}${g.oriente ? "→" : "–"}${nom(x.vers)}${x.poids !== null ? ` ${nombreGraphe(x.poids)}` : ""}`),
    g.alt,
  ]
    .filter(Boolean)
    .join(" ");
}
