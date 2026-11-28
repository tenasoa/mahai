/**
 * Questions à choix (QCM, vrai/faux) et textes à trous. Les bonnes réponses sont dans le bloc :
 * l'élève coche ou remplit, puis vérifie lui-même (pas en mode examen). Le corrigé étant public,
 * rien n'est dévoilé de plus. Les textes acceptent des formules entre dollars : « $x^2$ ».
 */

/* ---------- Formules dans un texte ---------- */

export type Segment = { formule: boolean; t: string };

/** « Si $x = 2$ alors » → texte, formule, texte. Un dollar seul reste du texte ; « \$ » aussi. */
export function decouperFormules(s: string): Segment[] {
  const r: Segment[] = [];
  const re = /(?<!\\)\$([^$]+?)(?<!\\)\$/g;
  let i = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > i) r.push({ formule: false, t: s.slice(i, m.index) });
    r.push({ formule: true, t: m[1]! });
    i = m.index + m[0].length;
  }
  if (i < s.length) r.push({ formule: false, t: s.slice(i) });
  return r.map((x) => (x.formule ? x : { ...x, t: x.t.replace(/\\\$/g, "$") })).filter((x) => x.t);
}

/* ---------- QCM ---------- */

export type Choix = { texte: string; juste: boolean };
export type Numerotation = "A" | "a" | "1";
export type Qcm = {
  choix: Choix[];
  /** Explication montrée après la vérification. */
  explication: string;
  numerotation: Numerotation;
  /** Choix côte à côte (réponses courtes) ou l'un sous l'autre. */
  enLigne: boolean;
};

export const LIMITES_QCM = { choix: 10, texte: 300, explication: 1000 } as const;

/** Structure d'un nouveau QCM : quatre choix vides, le premier marqué juste. */
export const QCM_DEFAUT: Qcm = {
  choix: [
    { texte: "", juste: true },
    { texte: "", juste: false },
    { texte: "", juste: false },
    { texte: "", juste: false },
  ],
  explication: "",
  numerotation: "A",
  enLigne: false,
};

const NUMEROTATIONS: Numerotation[] = ["A", "a", "1"];
const chaine = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Valeurs vérifiées ; `garderVides` pour l'éditeur (choix en cours de saisie). */
export function normaliserQcm(a: Record<string, unknown> | undefined | null, garderVides = false): Qcm {
  const choix = (Array.isArray(a?.choix) ? a.choix : []).slice(0, LIMITES_QCM.choix).flatMap((c): Choix[] => {
    if (!c || typeof c !== "object") return [];
    const o = c as Record<string, unknown>;
    const texte = chaine(o.texte, LIMITES_QCM.texte);
    return texte.trim() || garderVides ? [{ texte, juste: o.juste === true }] : [];
  });
  return {
    choix,
    explication: chaine(a?.explication, LIMITES_QCM.explication),
    numerotation: NUMEROTATIONS.includes(a?.numerotation as Numerotation) ? (a!.numerotation as Numerotation) : "A",
    enLigne: a?.enLigne === true,
  };
}

/** A, B, C… ; a, b, c… ; 1, 2, 3… */
export function repere(i: number, n: Numerotation): string {
  if (n === "1") return String(i + 1);
  const lettre = String.fromCharCode(65 + (i % 26));
  return n === "a" ? lettre.toLowerCase() : lettre;
}

/** Plusieurs bonnes réponses : cases à cocher (sinon boutons radio). */
export const estMultiple = (q: Qcm) => q.choix.filter((c) => c.juste).length > 1;

/** Problème qui empêche d'enregistrer le QCM, ou null. */
export function erreurQcm(q: Qcm): string | null {
  const remplis = q.choix.filter((c) => c.texte.trim());
  if (remplis.length < 2) return "Il faut au moins deux choix remplis.";
  if (!remplis.some((c) => c.juste)) return "Cochez au moins une bonne réponse.";
  return null;
}

export type EtatChoix = "bon" | "oubli" | "faux" | null;

/** Correction d'une réponse : juste si exactement les bons choix sont cochés. */
export function corrigerQcm(q: Qcm, coches: number[]): { juste: boolean; etats: EtatChoix[] } {
  const etats = q.choix.map((c, i): EtatChoix => {
    const coche = coches.includes(i);
    if (c.juste) return coche ? "bon" : "oubli";
    return coche ? "faux" : null;
  });
  return { juste: etats.every((e) => e === "bon" || e === null), etats };
}

export const bonnesReponses = (q: Qcm) =>
  q.choix.flatMap((c, i) => (c.juste ? [repere(i, q.numerotation)] : [])).join(", ");

export function texteQcm(q: Qcm): string {
  return ["QCM", ...q.choix.map((c) => c.texte), q.explication].filter(Boolean).join(" ");
}

/* ---------- Texte à trous ---------- */

export type Trous = {
  /** Texte où chaque trou s'écrit [[réponse]] ou [[réponse|variante acceptée]]. */
  texte: string;
  /** Liste des mots à placer, rangés par ordre alphabétique. */
  banque: boolean;
  /** Mots en plus dans la liste (pièges). */
  intrus: string[];
  explication: string;
};

export const LIMITES_TROUS = { texte: 4000, trous: 60, intrus: 20, mot: 60, explication: 1000 } as const;

export const TROUS_DEFAUT: Trous = { texte: "", banque: false, intrus: [], explication: "" };

export function normaliserTrous(a: Record<string, unknown> | undefined | null): Trous {
  const intrus = (Array.isArray(a?.intrus) ? a.intrus : [])
    .flatMap((m) => (typeof m === "string" && m.trim() ? [m.trim().slice(0, LIMITES_TROUS.mot)] : []))
    .slice(0, LIMITES_TROUS.intrus);
  return {
    texte: chaine(a?.texte, LIMITES_TROUS.texte),
    banque: a?.banque === true,
    intrus,
    explication: chaine(a?.explication, LIMITES_TROUS.explication),
  };
}

export type MorceauTrous = { trou: false; t: string } | { trou: true; reponses: string[]; n: number };

/** Le texte en morceaux : texte libre et trous (numérotés à partir de 0). */
export function morceauxTrous(texte: string): MorceauTrous[] {
  const r: MorceauTrous[] = [];
  const re = /\[\[([^\]]*)\]\]/g;
  let i = 0;
  let n = 0;
  for (let m = re.exec(texte); m; m = re.exec(texte)) {
    const reponses = m[1]!
      .split("|")
      .map((x) => x.trim())
      .filter(Boolean);
    if (!reponses.length || n >= LIMITES_TROUS.trous) continue;
    if (m.index > i) r.push({ trou: false, t: texte.slice(i, m.index) });
    r.push({ trou: true, reponses, n: n++ });
    i = m.index + m[0].length;
  }
  if (i < texte.length) r.push({ trou: false, t: texte.slice(i) });
  return r;
}

const comparable = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").replace(/[’ʼ]/g, "'").toLocaleLowerCase("fr");

/** Réponse acceptée : sans tenir compte des majuscules ni des espaces en trop (les accents comptent). */
export const trouJuste = (saisie: string, reponses: string[]) => reponses.some((r) => comparable(r) === comparable(saisie));

/**
 * Mots de la liste : la première réponse de chaque trou et les intrus, une seule fois chacun
 * (« est » ou « et » : chaque mot sert plusieurs fois), par ordre alphabétique.
 */
export function motsBanque(t: Trous): string[] {
  const mots = morceauxTrous(t.texte).flatMap((m) => (m.trou ? [m.reponses[0]!] : []));
  const uniques = new Map([...mots, ...t.intrus].map((m) => [comparable(m), m]));
  return [...uniques.values()].sort((a, b) => a.localeCompare(b, "fr"));
}

export function erreurTrous(t: Trous): string | null {
  if (!morceauxTrous(t.texte).some((m) => m.trou)) return "Ajoutez au moins un trou : [[réponse]].";
  return null;
}

export function texteTrous(t: Trous): string {
  const texte = morceauxTrous(t.texte)
    .map((m) => (m.trou ? m.reponses[0] : m.t))
    .join("");
  return ["Texte à trous", texte, ...t.intrus, t.explication].filter(Boolean).join(" ");
}
