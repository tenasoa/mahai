/**
 * Code d'un téléchargement de sujet, imprimé dans le filigrane du PDF et recherché par l'admin.
 *
 * 8 caractères tirés d'un alphabet de 32 signes sans ambiguïté (ni 0/O ni 1/I) : 40 bits, assez
 * pour ne pas deviner un code et pour rendre les collisions très rares (la base les refuse).
 * Affiché en deux groupes, « ABCD-EFGH », pour être recopié sans erreur.
 */
export const ALPHABET_CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const LONGUEUR_CODE = 8;

/** Nouveau code aléatoire (CSPRNG). 256 est un multiple de 32 : le tirage n'est pas biaisé. */
export function genererCode(): string {
  const octets = crypto.getRandomValues(new Uint8Array(LONGUEUR_CODE));
  let code = "";
  for (const o of octets) code += ALPHABET_CODE[o % ALPHABET_CODE.length];
  return code;
}

/**
 * Code saisi par l'admin → forme enregistrée, ou `null` s'il ne peut pas être un code.
 * Accepte minuscules, espaces et tirets (« abcd-efgh », « ABCD EFGH »).
 */
export function normaliserCode(saisie: string): string | null {
  const code = saisie.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== LONGUEUR_CODE) return null;
  for (const c of code) if (!ALPHABET_CODE.includes(c)) return null;
  return code;
}

/** « ABCDEFGH » → « ABCD-EFGH ». */
export function afficherCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Prénom (premier mot du nom), jamais l'adresse e-mail. */
export function prenom(nom: string): string {
  const premier = nom.trim().split(/\s+/)[0] ?? "";
  return premier.length > 30 ? premier.slice(0, 30) : premier;
}

/** Date et heure de Madagascar : « 28/11/2026 à 14:05 ». */
export function dateHeure(d: Date): string {
  const date = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Indian/Antananarivo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
  const heure = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Indian/Antananarivo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
  return `${date} à ${heure}`;
}

/**
 * Texte → chaîne CSS entre guillemets où tout signe hors [A-Za-z0-9 espace . , : -] est écrit en
 * échappement hexadécimal. Rien ne peut donc sortir de la chaîne ni fermer la balise <style>.
 */
export function chaineCss(texte: string): string {
  let sortie = "";
  for (const c of texte) {
    // L'espace final termine l'échappement : CSS le consomme, il n'apparaît pas dans le texte.
    sortie += /^[A-Za-z0-9 .,:-]$/.test(c) ? c : `\\${c.codePointAt(0)!.toString(16).padStart(6, "0")} `;
  }
  return `"${sortie}"`;
}
