import { pointsPour, texteBrut, totalPoints, type Noeud } from "../document/nettoyer";

/**
 * Correction de copie par l'IA, partie sans accès au réseau (testable seule) : barème du sujet,
 * texte numéroté envoyé au modèle, consignes, et lecture prudente de sa réponse. Le traitement
 * lui-même est dans workers/correction.ts, l'accès aux données dans correction.server.ts.
 */

export const LIMITES_CORRECTION = {
  /** Pages par copie. */
  pages: 6,
  /** Octets par photo reçue (compressée dans le navigateur quand JavaScript est là). */
  taille: 5 * 1024 * 1024,
  /** Copies par élève sur 24 h (sauf admin). */
  parJour: 3,
  /** Copies pour tout le site sur 24 h : protège le quota gratuit de Workers AI. */
  global: 25,
  /** Durée de conservation des photos. */
  jours: 30,
} as const;

/** Modèle de vision et de correction (Workers AI) : lit l'écriture manuscrite, peu coûteux. */
export const MODELE = "@cf/google/gemma-4-26b-a4b-it";

export const STATUTS_QUESTION = ["juste", "partiel", "faux", "absent"] as const;
export type StatutQuestion = (typeof STATUTS_QUESTION)[number];

export type QuestionCorrigee = {
  repere: string;
  points: number;
  sur: number | null;
  statut: StatutQuestion;
  commentaire: string;
  correction: string;
};

export type ResultatCorrection = {
  note: number;
  sur: number | null;
  appreciation: string;
  /** Faux si la copie est presque illisible ou ne correspond pas au sujet. */
  lisible: boolean;
  questions: QuestionCorrigee[];
};

export type ElementBareme = {
  /** « 2.3 » (exercice 2, question 3) ou « 4 » (question hors exercice). */
  repere: string;
  sur: number | null;
  /** Exercice parent et son barème, quand il en a un. */
  exercice: { repere: string; sur: number | null } | null;
};

const arrondi = (n: number, pas = 0.25) => Math.round(n / pas) * pas;
const texte = (n: Noeud) => texteBrut(n).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

/** Barème question par question, dans l'ordre du sujet (numérotation de `planDocument`). */
export function baremeSujet(enonce: Noeud, serie?: string | null): ElementBareme[] {
  const liste: ElementBareme[] = [];
  let exercices = 0;
  let questions = 0;
  for (const n of enonce.content ?? []) {
    if (n.type === "exercice") {
      const k = ++exercices;
      const ex = { repere: String(k), sur: pointsPour(n.attrs, serie) };
      const qs = (n.content ?? []).filter((q) => q.type === "question");
      if (!qs.length) liste.push({ repere: `Ex. ${k}`, sur: ex.sur, exercice: null });
      qs.forEach((q, j) => liste.push({ repere: `${k}.${j + 1}`, sur: pointsPour(q.attrs, serie), exercice: ex }));
    } else if (n.type === "question") {
      liste.push({ repere: String(++questions), sur: pointsPour(n.attrs, serie), exercice: null });
    }
  }
  return liste;
}

const pts = (p: number | null) => (p === null ? "" : ` (${String(p).replace(".", ",")} pt${p > 1 ? "s" : ""})`);

/**
 * Document en texte avec les repères du barème : « Exercice 2 (5 pts) », « [2.3] (1 pt) ».
 * Sert pour l'énoncé (avec les points) et pour le corrigé (même structure, sans les points).
 */
export function texteNumerote(doc: Noeud | null | undefined, serie?: string | null, avecPoints = true): string {
  if (!doc) return "";
  const morceaux: string[] = [];
  let exercices = 0;
  let questions = 0;
  for (const n of doc.content ?? []) {
    if (n.type === "exercice") {
      const k = ++exercices;
      const titre = String(n.attrs?.titre ?? "").trim();
      morceaux.push(`## Exercice ${k}${titre ? ` — ${titre}` : ""}${avecPoints ? pts(pointsPour(n.attrs, serie)) : ""}`);
      let j = 0;
      for (const q of n.content ?? []) {
        if (q.type === "question") {
          j++;
          morceaux.push(`[${k}.${j}]${avecPoints ? pts(pointsPour(q.attrs, serie)) : ""} ${texte(q)}`);
        } else {
          const t = texte(q);
          if (t) morceaux.push(t);
        }
      }
    } else if (n.type === "question") {
      const j = ++questions;
      morceaux.push(`[${j}]${avecPoints ? pts(pointsPour(n.attrs, serie)) : ""} ${texte(n)}`);
    } else {
      const t = texte(n);
      if (t) morceaux.push(t);
    }
  }
  return morceaux.join("\n\n");
}

/* ---------- Consignes au modèle ---------- */

export const CONSIGNE_LECTURE = `Tu transcris fidèlement la photo d'une copie d'élève écrite à la main, en français.
- Recopie exactement ce qui est écrit, dans l'ordre, sans corriger les fautes ni compléter.
- Garde les numéros de questions tels qu'ils sont écrits (« 1) », « Exercice 2 », « 3.b »…).
- Écris les formules et calculs en LaTeX entre $…$ ; les schémas, en une ligne : [schéma : …].
- Un passage que tu ne peux pas lire : [illisible]. Ce qui est barré : ne le recopie pas.
- Si la photo ne montre pas une copie, réponds seulement : [pas de copie].
Réponds uniquement par la transcription, sans commentaire.`;

export const CONSIGNE_CORRECTION = `Tu es correcteur d'examen (CEPE, BEPC, BAC à Madagascar). Tu corriges la copie d'un élève avec l'énoncé, le corrigé et le barème donnés.
- Note chaque repère du barème, en points, sans jamais dépasser les points prévus.
- Une méthode différente du corrigé mais juste vaut tous les points.
- Démarche juste avec une erreur de calcul ou de recopie : points partiels (statut « partiel »).
- Question non traitée ou introuvable sur la copie : statut « absent », 0 point.
- La copie a été lue automatiquement : un passage [illisible] n'est pas une faute, mais il ne rapporte pas de points ; signale-le dans le commentaire.
- commentaire : une ou deux phrases à l'élève, en le tutoyant, précises : ce qui est juste, l'erreur exacte.
- correction : la réponse attendue, brève, formules en LaTeX entre $…$.
- appreciation : deux ou trois phrases d'ensemble, honnêtes et encourageantes.
- lisible : false seulement si la copie est presque entièrement illisible ou ne traite pas ce sujet.
Réponds uniquement par le JSON demandé.`;

/** Message de l'utilisateur pour la correction : tout le contexte en texte. */
export function demandeCorrection(d: {
  titre: string;
  enonce: string;
  corrige: string;
  bareme: ElementBareme[];
  total: number | null;
  copie: string[];
}): string {
  const bareme = d.bareme.length
    ? d.bareme.map((b) => `- ${b.repere} : ${b.sur === null ? "points non précisés" : `${b.sur} pt(s)`}`).join("\n")
    : "Pas de barème par question : découpe la copie selon les questions de l'énoncé et donne pour repère leur numéro.";
  return [
    `# Sujet : ${d.titre}`,
    `## Énoncé\n${d.enonce}`,
    `## Barème${d.total !== null ? ` (total ${d.total} points)` : ""}\n${bareme}`,
    `## Corrigé\n${d.corrige || "(pas de corrigé : appuie-toi sur l'énoncé)"}`,
    `## Copie de l'élève (lecture automatique)\n${d.copie.map((p, i) => `### Page ${i + 1}\n${p}`).join("\n\n")}`,
  ].join("\n\n");
}

/** Schéma JSON imposé à la réponse de correction (JSON mode de Workers AI). */
export const SCHEMA_RESULTAT = {
  type: "object",
  properties: {
    lisible: { type: "boolean" },
    appreciation: { type: "string" },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          repere: { type: "string" },
          points: { type: "number" },
          statut: { type: "string", enum: [...STATUTS_QUESTION] },
          commentaire: { type: "string" },
          correction: { type: "string" },
        },
        required: ["repere", "points", "statut", "commentaire", "correction"],
      },
    },
  },
  required: ["lisible", "appreciation", "questions"],
} as const;

/* ---------- Lecture de la réponse ---------- */

/** Texte renvoyé par Workers AI (format chat completions ou `response`). */
export function texteReponse(r: unknown): string {
  const o = r as { choices?: { message?: { content?: unknown } }[]; response?: unknown } | null;
  const c = o?.choices?.[0]?.message?.content ?? o?.response;
  if (typeof c === "string") return c;
  return c && typeof c === "object" ? JSON.stringify(c) : "";
}

/** Objet JSON d'une réponse de modèle, même entouré de ```json ou de texte. */
export function lireJson(t: string): unknown {
  const debut = t.indexOf("{");
  const fin = t.lastIndexOf("}");
  if (debut < 0 || fin <= debut) return null;
  try {
    return JSON.parse(t.slice(debut, fin + 1));
  } catch {
    return null;
  }
}

/** Repère comparable : « Question 2.3 », « 2-3 », « 2.3) » → « 2.3 ». */
export const cleRepere = (r: string) =>
  r
    .toLowerCase()
    .replace(/ex(ercice)?\.?\s*/g, "ex")
    .replace(/q(uestion)?\.?\s*/g, "")
    .replace(/[-–,/]/g, ".")
    .replace(/[^a-z0-9.]/g, "")
    .replace(/\.+$/, "");

const chaine = (v: unknown, max = 1200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Résultat sûr à partir de la réponse du modèle : une ligne par repère du barème (dans l'ordre,
 * « absent » s'il l'a oublié), points bornés par le barème (et par celui de l'exercice), au
 * quart de point. Sans barème, garde les repères du modèle. Renvoie null si rien d'exploitable.
 */
export function normaliserResultat(brut: unknown, bareme: ElementBareme[], total: number | null): ResultatCorrection | null {
  const o = brut as { lisible?: unknown; appreciation?: unknown; questions?: unknown } | null;
  if (!o || typeof o !== "object" || !Array.isArray(o.questions)) return null;

  const recues = new Map<string, Record<string, unknown>>();
  for (const q of o.questions as Record<string, unknown>[]) {
    if (q && typeof q === "object" && typeof q.repere === "string" && !recues.has(cleRepere(q.repere))) recues.set(cleRepere(q.repere), q);
  }

  const ligne = (repere: string, sur: number | null, q: Record<string, unknown> | undefined): QuestionCorrigee => {
    const statut = STATUTS_QUESTION.includes(q?.statut as StatutQuestion) ? (q!.statut as StatutQuestion) : "absent";
    let points = typeof q?.points === "number" && Number.isFinite(q.points) ? Math.max(0, q.points) : 0;
    if (sur !== null) points = Math.min(points, sur);
    if (statut === "absent") points = 0;
    return {
      repere,
      points: arrondi(points),
      sur,
      statut: q ? statut : "absent",
      commentaire: q ? chaine(q.commentaire) : "Pas de réponse trouvée sur la copie.",
      correction: q ? chaine(q.correction) : "",
    };
  };

  let questions: QuestionCorrigee[];
  if (bareme.length) {
    questions = bareme.map((b) => ligne(b.repere, b.sur, recues.get(cleRepere(b.repere))));
    // Barème d'exercice : la somme de ses questions ne le dépasse pas.
    const parExercice = new Map<string, { sur: number; lignes: QuestionCorrigee[] }>();
    bareme.forEach((b, i) => {
      if (!b.exercice || b.exercice.sur === null) return;
      if (!parExercice.has(b.exercice.repere)) parExercice.set(b.exercice.repere, { sur: b.exercice.sur, lignes: [] });
      parExercice.get(b.exercice.repere)!.lignes.push(questions[i]!);
    });
    for (const { sur, lignes } of parExercice.values()) {
      const somme = lignes.reduce((s, l) => s + l.points, 0);
      if (somme > sur && somme > 0) for (const l of lignes) l.points = arrondi((l.points * sur) / somme);
    }
  } else {
    questions = [...recues.entries()].slice(0, 60).map(([, q]) => ligne(chaine(q.repere, 20), null, q));
  }

  const note = Math.round(questions.reduce((s, q) => s + q.points, 0) * 100) / 100;
  const sommeBareme = bareme.length && bareme.every((b) => b.sur !== null) ? bareme.reduce((s, b) => s + b.sur!, 0) : null;
  const sur = total ?? sommeBareme;
  return {
    note: sur !== null ? Math.min(note, sur) : note,
    sur,
    appreciation: chaine(o.appreciation, 2000),
    lisible: o.lisible !== false,
    questions,
  };
}

/** Total du sujet pour la série choisie (raccourci pour l'appelant). */
export const totalSujet = (enonce: Noeud, serie?: string | null) => totalPoints(enonce, serie);

/** Lecture d'un résultat enregistré (colonne JSON) : null s'il n'a pas la bonne forme. */
export function resultatEnregistre(v: unknown): ResultatCorrection | null {
  const r = v as ResultatCorrection | null;
  return r && typeof r === "object" && Array.isArray(r.questions) && typeof r.note === "number" ? r : null;
}

/** « 12,5 » */
export const nombreNote = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Message affiché à l'élève quand le traitement échoue (le détail reste dans les journaux). */
export function messageEchec(e: unknown): string {
  const t = e instanceof Error ? e.message : String(e);
  if (/3036|allocation|quota|neurons?|rate.?limit|429/i.test(t)) {
    return "Le service de correction a atteint sa limite pour aujourd'hui. Réessaie demain.";
  }
  if (/pas de copie/i.test(t)) return "Les photos ne montrent pas une copie.";
  return "La correction n'a pas pu aboutir. Réessaie dans quelques minutes.";
}
