/**
 * Ordonnancement de projet : tâches, durées et antériorités ; dates au plus tôt et au plus tard,
 * marges, chemin critique ; réseau MPM (tâches sur les sommets) ou PERT (tâches sur les arcs,
 * avec les tâches fictives nécessaires).
 */

export type Tache = {
  /** Code court : « A », « T1 ». */
  code: string;
  libelle: string;
  duree: number;
  /** Codes des tâches antérieures (qui doivent être finies avant). */
  avant: string[];
};
export type Representation = "mpm" | "pert";
export type Ordonnancement = {
  taches: Tache[];
  representation: Representation;
  /** Dates au plus tôt et au plus tard dans le dessin (sinon cases vides, à remplir par l'élève). */
  dates: boolean;
  /** Chemin critique en gras. */
  critique: boolean;
  /** Unité de durée : « jours », « semaines », « h ». */
  unite: string;
  alt: string;
};

export const LIMITES_ORDO = { taches: 20, code: 4, libelle: 60, duree: 10000, unite: 15 } as const;

/** Petit projet de départ (structure à remplacer par celle de l'énoncé). */
export const ORDO_DEFAUT: Ordonnancement = {
  taches: [
    { code: "A", libelle: "", duree: 3, avant: [] },
    { code: "B", libelle: "", duree: 2, avant: [] },
    { code: "C", libelle: "", duree: 4, avant: ["A"] },
    { code: "D", libelle: "", duree: 2, avant: ["A", "B"] },
    { code: "E", libelle: "", duree: 3, avant: ["C", "D"] },
  ],
  representation: "mpm",
  dates: true,
  critique: true,
  unite: "jours",
  alt: "",
};

const chaine = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(LIMITES_ORDO.duree, Math.max(0, v)) : 0);

/** Codes nettoyés et uniques ; antériorités vers des tâches existantes, sans la tâche elle-même. */
export function normaliserOrdo(a: Record<string, unknown> | undefined | null): Ordonnancement {
  const brutes = (Array.isArray(a?.taches) ? a.taches : []).slice(0, LIMITES_ORDO.taches);
  const vus = new Set<string>();
  const taches: Tache[] = [];
  for (const b of brutes) {
    if (!b || typeof b !== "object") continue;
    const o = b as Record<string, unknown>;
    const code = chaine(o.code, LIMITES_ORDO.code).trim();
    if (!code || vus.has(code)) continue;
    vus.add(code);
    taches.push({
      code,
      libelle: chaine(o.libelle, LIMITES_ORDO.libelle),
      duree: nombre(o.duree),
      avant: Array.isArray(o.avant) ? o.avant.filter((x): x is string => typeof x === "string") : [],
    });
  }
  for (const t of taches) t.avant = [...new Set(t.avant.filter((c) => c !== t.code && vus.has(c)))];
  return {
    taches,
    representation: a?.representation === "pert" ? "pert" : "mpm",
    dates: a?.dates !== false,
    critique: a?.critique !== false,
    unite: chaine(a?.unite, LIMITES_ORDO.unite).trim(),
    alt: chaine(a?.alt, 300),
  };
}

/** Code libre pour une nouvelle tâche : A, B… Z, puis T21… */
export function codeLibre(o: Ordonnancement): string {
  const pris = new Set(o.taches.map((t) => t.code));
  for (let i = 0; i < 26; i++) {
    const c = String.fromCharCode(65 + i);
    if (!pris.has(c)) return c;
  }
  for (let i = 1; ; i++) if (!pris.has(`T${i}`)) return `T${i}`;
}

export type DatesTache = {
  code: string;
  /** Niveau dans le graphe : 1 pour les tâches sans antérieure. */
  rang: number;
  tot: number;
  tard: number;
  margeTotale: number;
  margeLibre: number;
  critique: boolean;
  suivantes: string[];
};
export type Analyse =
  | { ok: true; taches: DatesTache[]; duree: number; chemins: string[][] }
  | { ok: false; cycle: string[] };

const EPS = 1e-9;
const egal = (a: number, b: number) => Math.abs(a - b) < EPS;

/** Dates, marges et chemins critiques ; ou le circuit qui rend le projet impossible. */
export function analyser(o: Ordonnancement): Analyse {
  const parCode = new Map(o.taches.map((t) => [t.code, t]));
  const suivantes = new Map(o.taches.map((t) => [t.code, [] as string[]]));
  for (const t of o.taches) for (const p of t.avant) suivantes.get(p)!.push(t.code);

  // Ordre topologique (Kahn) ; ce qui reste est sur un circuit.
  const entrants = new Map(o.taches.map((t) => [t.code, t.avant.length]));
  const file = o.taches.filter((t) => !t.avant.length).map((t) => t.code);
  const ordre: string[] = [];
  while (file.length) {
    const c = file.shift()!;
    ordre.push(c);
    for (const s of suivantes.get(c)!) {
      entrants.set(s, entrants.get(s)! - 1);
      if (entrants.get(s) === 0) file.push(s);
    }
  }
  if (ordre.length < o.taches.length) return { ok: false, cycle: trouverCircuit(o, new Set(ordre)) };

  const rang = new Map<string, number>();
  const tot = new Map<string, number>();
  for (const c of ordre) {
    const t = parCode.get(c)!;
    rang.set(c, 1 + Math.max(0, ...t.avant.map((p) => rang.get(p)!)));
    tot.set(c, Math.max(0, ...t.avant.map((p) => tot.get(p)! + parCode.get(p)!.duree)));
  }
  const duree = Math.max(0, ...o.taches.map((t) => tot.get(t.code)! + t.duree));
  const tard = new Map<string, number>();
  for (const c of [...ordre].reverse()) {
    const t = parCode.get(c)!;
    const s = suivantes.get(c)!;
    tard.set(c, (s.length ? Math.min(...s.map((x) => tard.get(x)!)) : duree) - t.duree);
  }

  const taches = o.taches.map((t): DatesTache => {
    const s = suivantes.get(t.code)!;
    const fin = tot.get(t.code)! + t.duree;
    const margeTotale = tard.get(t.code)! - tot.get(t.code)!;
    return {
      code: t.code,
      rang: rang.get(t.code)!,
      tot: tot.get(t.code)!,
      tard: tard.get(t.code)!,
      margeTotale,
      margeLibre: (s.length ? Math.min(...s.map((x) => tot.get(x)!)) : duree) - fin,
      critique: egal(margeTotale, 0),
      suivantes: s,
    };
  });

  // Chemins critiques : de tâche critique en tâche critique qui la suit sans attente.
  const dates = new Map(taches.map((d) => [d.code, d]));
  const chemins: string[][] = [];
  const suivre = (c: string, chemin: string[]) => {
    if (chemins.length >= 10) return;
    const d = dates.get(c)!;
    const fin = d.tot + parCode.get(c)!.duree;
    const prochaines = d.suivantes.filter((s) => dates.get(s)!.critique && egal(dates.get(s)!.tot, fin));
    if (!prochaines.length) {
      if (egal(fin, duree)) chemins.push(chemin);
      return;
    }
    for (const s of prochaines) suivre(s, [...chemin, s]);
  };
  for (const d of taches) if (d.critique && egal(d.tot, 0) && !parCode.get(d.code)!.avant.length) suivre(d.code, [d.code]);

  return { ok: true, taches, duree, chemins };
}

function trouverCircuit(o: Ordonnancement, sansCircuit: Set<string>): string[] {
  const avant = new Map(o.taches.map((t) => [t.code, t.avant.filter((p) => !sansCircuit.has(p))]));
  // On remonte les antériorités depuis une tâche bloquée jusqu'à revenir sur ses pas.
  let c = o.taches.find((t) => !sansCircuit.has(t.code))!.code;
  const vus: string[] = [];
  while (!vus.includes(c)) {
    vus.push(c);
    c = avant.get(c)![0]!;
  }
  return vus.slice(vus.indexOf(c)).reverse();
}

/* ---------- Réseau PERT : tâches sur les arcs ---------- */

export type Evenement = { id: number; numero: number; rang: number; tot: number; tard: number };
export type ArcPert = { de: number; vers: number; tache: string | null; duree: number; critique: boolean };
export type ReseauPert = { evenements: Evenement[]; arcs: ArcPert[] };

/**
 * Construit le graphe PERT : un événement par ensemble d'antérieures distinct (« A et B
 * finies »), une tâche fictive (durée 0) seulement là où elle est nécessaire : quand une tâche
 * doit être finie pour plusieurs ensembles, ou quand deux tâches relieraient les deux mêmes
 * événements.
 */
export function reseauPert(o: Ordonnancement): ReseauPert | null {
  const a = analyser(o);
  if (!a.ok) return null;
  const cle = (s: string[]) => [...s].sort().join("\u0000");
  const DEBUT = 0;
  let suivant = 1;
  const parEnsemble = new Map<string, number>();
  const ensembles = new Map<string, string[]>();
  for (const t of o.taches) {
    if (!t.avant.length) continue;
    const k = cle(t.avant);
    if (!parEnsemble.has(k)) {
      parEnsemble.set(k, suivant++);
      ensembles.set(k, t.avant);
    }
  }
  const FIN = suivant++;
  const arcs: { de: number; vers: number; tache: string | null; duree: number }[] = [];
  const fictifs = new Set<string>();
  const fictif = (de: number, vers: number) => {
    if (de === vers || fictifs.has(`${de}-${vers}`)) return;
    fictifs.add(`${de}-${vers}`);
    arcs.push({ de, vers, tache: null, duree: 0 });
  };
  const paires = new Set<string>();

  for (const t of o.taches) {
    const depart = t.avant.length ? parEnsemble.get(cle(t.avant))! : DEBUT;
    const dans = [...ensembles.entries()].filter(([, s]) => s.includes(t.code)).map(([k]) => k);
    const seul = dans.find((k) => ensembles.get(k)!.length === 1);
    let arrivee: number;
    let reste: string[];
    if (!dans.length) {
      arrivee = FIN;
      reste = [];
    } else if (seul) {
      arrivee = parEnsemble.get(seul)!;
      reste = dans.filter((k) => k !== seul);
    } else if (dans.length === 1) {
      arrivee = parEnsemble.get(dans[0]!)!;
      reste = [];
    } else {
      arrivee = suivant++;
      reste = dans;
    }
    // Deux tâches entre les mêmes événements : la seconde finit sur son propre événement.
    if (paires.has(`${depart}-${arrivee}`)) {
      const propre = suivant++;
      fictif(propre, arrivee);
      arrivee = propre;
    }
    paires.add(`${depart}-${arrivee}`);
    arcs.push({ de: depart, vers: arrivee, tache: t.code, duree: t.duree });
    for (const k of reste) fictif(arrivee, parEnsemble.get(k)!);
  }

  // Événements utilisés, rangs (plus long chemin en arcs) et dates.
  const ids = [...new Set([DEBUT, ...arcs.flatMap((x) => [x.de, x.vers])])];
  const sortants = new Map(ids.map((i) => [i, arcs.filter((x) => x.de === i)]));
  const entrants = new Map(ids.map((i) => [i, arcs.filter((x) => x.vers === i)]));
  const ordre: number[] = [];
  const reste = new Map(ids.map((i) => [i, entrants.get(i)!.length]));
  const file = ids.filter((i) => reste.get(i) === 0);
  while (file.length) {
    const i = file.shift()!;
    ordre.push(i);
    for (const x of sortants.get(i)!) {
      reste.set(x.vers, reste.get(x.vers)! - 1);
      if (reste.get(x.vers) === 0) file.push(x.vers);
    }
  }
  const rang = new Map<number, number>();
  const tot = new Map<number, number>();
  for (const i of ordre) {
    const e = entrants.get(i)!;
    rang.set(i, e.length ? 1 + Math.max(...e.map((x) => rang.get(x.de)!)) : 0);
    tot.set(i, e.length ? Math.max(...e.map((x) => tot.get(x.de)! + x.duree)) : 0);
  }
  const fin = Math.max(...ordre.map((i) => tot.get(i)!));
  const tard = new Map<number, number>();
  for (const i of [...ordre].reverse()) {
    const s = sortants.get(i)!;
    tard.set(i, s.length ? Math.min(...s.map((x) => tard.get(x.vers)! - x.duree)) : fin);
  }
  // Numéros 1, 2, 3… par rang, puis dans l'ordre de création.
  const numerotes = [...ordre].sort((x, y) => rang.get(x)! - rang.get(y)! || x - y);
  const numero = new Map(numerotes.map((i, k) => [i, k + 1]));
  const critiqueEvt = (i: number) => egal(tot.get(i)!, tard.get(i)!);

  return {
    evenements: numerotes.map((i) => ({ id: i, numero: numero.get(i)!, rang: rang.get(i)!, tot: tot.get(i)!, tard: tard.get(i)! })),
    arcs: arcs.map((x) => ({
      ...x,
      critique: critiqueEvt(x.de) && critiqueEvt(x.vers) && egal(tot.get(x.de)! + x.duree, tot.get(x.vers)!),
    })),
  };
}

/* ---------- Disposition en colonnes ---------- */

/**
 * Lignes des nœuds de chaque colonne : ordre par barycentre des prédécesseurs (moins de
 * croisements), puis centrées. Renvoie la ligne (fractionnaire) de chaque nœud.
 */
export function disposer<K>(noeuds: { id: K; rang: number }[], predecesseurs: (id: K) => K[]): { ligne: Map<K, number>; lignes: number } {
  const colonnes = new Map<number, K[]>();
  for (const n of [...noeuds].sort((a, b) => a.rang - b.rang)) {
    if (!colonnes.has(n.rang)) colonnes.set(n.rang, []);
    colonnes.get(n.rang)!.push(n.id);
  }
  const lignes = Math.max(1, ...[...colonnes.values()].map((c) => c.length));
  const ligne = new Map<K, number>();
  for (const rang of [...colonnes.keys()].sort((a, b) => a - b)) {
    const col = colonnes.get(rang)!;
    const bary = new Map(
      col.map((id, k) => {
        const p = predecesseurs(id).filter((x) => ligne.has(x));
        return [id, p.length ? p.reduce((s, x) => s + ligne.get(x)!, 0) / p.length : k];
      }),
    );
    col.sort((a, b) => bary.get(a)! - bary.get(b)!);
    const decalage = (lignes - col.length) / 2;
    col.forEach((id, k) => ligne.set(id, k + decalage));
  }
  return { ligne, lignes };
}

export function nombreFr(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

export function texteOrdo(o: Ordonnancement): string {
  return [
    o.representation === "pert" ? "Graphe PERT" : "Graphe MPM",
    ...o.taches.map((t) => `${t.code} ${t.libelle} ${nombreFr(t.duree)} ${t.avant.join(" ")}`),
    o.alt,
  ]
    .filter(Boolean)
    .join(" ");
}
