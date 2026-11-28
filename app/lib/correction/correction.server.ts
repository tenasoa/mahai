import { env } from "cloudflare:workers";
import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";

import type { Db } from "~/db/db.server";
import { correction, sujet, type StatutCorrection } from "~/db/schema";
import { typeImage } from "~/lib/medias/medias";
import { LIMITES_CORRECTION } from "./correction";

/** Accès aux corrections de copie : toujours filtré par l'élève propriétaire. */

const JOUR = 24 * 60 * 60 * 1000;

/** Copies envoyées sur les dernières 24 h, par l'élève et sur tout le site. */
export async function quotaRestant(db: Db, userId: string) {
  const depuis = new Date(Date.now() - JOUR);
  const [[moi], [tous]] = await Promise.all([
    db.select({ n: count() }).from(correction).where(and(eq(correction.userId, userId), gte(correction.creeLe, depuis))),
    db.select({ n: count() }).from(correction).where(gte(correction.creeLe, depuis)),
  ]);
  return {
    eleve: Math.max(0, LIMITES_CORRECTION.parJour - (moi?.n ?? 0)),
    site: Math.max(0, LIMITES_CORRECTION.global - (tous?.n ?? 0)),
  };
}

export type PhotoRecue = { octets: Uint8Array; type: string; ext: string };

/**
 * Photos d'un formulaire : 1 à 6 images (type vérifié par les premiers octets, 5 Mo au plus).
 * Renvoie un message d'erreur pour l'élève si quelque chose ne va pas.
 */
export async function lirePhotos(fichiers: FormDataEntryValue[]): Promise<PhotoRecue[] | string> {
  const images = fichiers.filter((f): f is File => f instanceof File && f.size > 0);
  if (!images.length) return "Ajoute au moins une photo de ta copie.";
  if (images.length > LIMITES_CORRECTION.pages) return `${LIMITES_CORRECTION.pages} pages au maximum par copie.`;
  const photos: PhotoRecue[] = [];
  for (const f of images) {
    if (f.size > LIMITES_CORRECTION.taille) return "Une photo dépasse 5 Mo : reprends-la ou réduis-la.";
    const octets = new Uint8Array(await f.arrayBuffer());
    const t = typeImage(octets.subarray(0, 16));
    if (!t || t.ext === "gif") return "Photos en JPEG, PNG ou WebP seulement.";
    photos.push({ octets, type: t.type, ext: t.ext });
  }
  return photos;
}

/** Enregistre les photos dans R2, crée la correction et lance le Workflow. */
export async function creerCorrection(
  db: Db,
  d: { userId: string; sujetId: string; serieId: string | null; photos: PhotoRecue[] },
): Promise<string> {
  const id = crypto.randomUUID();
  const pages: string[] = [];
  for (const p of d.photos) {
    const cle = `copies/${d.userId}/${crypto.randomUUID()}.${p.ext}`;
    await env.MEDIAS.put(cle, p.octets, { httpMetadata: { contentType: p.type } });
    pages.push(cle);
  }
  await db.insert(correction).values({ id, userId: d.userId, sujetId: d.sujetId, serieId: d.serieId, pages });
  await lancerCorrection(id);
  return id;
}

/** Démarre (ou relance) le traitement ; chaque lancement a son instance de Workflow. */
export async function lancerCorrection(id: string) {
  await env.CORRECTION.create({ id: `${id}-${Date.now().toString(36)}`, params: { id } });
}

export async function changerStatut(db: Db, id: string, statut: StatutCorrection, champs: Partial<typeof correction.$inferInsert> = {}) {
  await db.update(correction).set({ ...champs, statut }).where(eq(correction.id, id));
}

/** Corrections de l'élève, les plus récentes d'abord, avec le sujet. */
export async function correctionsDe(db: Db, userId: string, nombre = 20) {
  return db
    .select({
      id: correction.id,
      statut: correction.statut,
      resultat: correction.resultat,
      creeLe: correction.creeLe,
      titre: sujet.titre,
      slug: sujet.slug,
    })
    .from(correction)
    .innerJoin(sujet, eq(sujet.id, correction.sujetId))
    .where(eq(correction.userId, userId))
    .orderBy(desc(correction.creeLe))
    .limit(nombre);
}

/** Une correction de l'élève (null si elle n'existe pas ou n'est pas à lui). */
export async function correctionDe(db: Db, id: string, userId: string) {
  const [c] = await db
    .select({
      id: correction.id,
      statut: correction.statut,
      serieId: correction.serieId,
      pages: correction.pages,
      transcription: correction.transcription,
      resultat: correction.resultat,
      erreur: correction.erreur,
      creeLe: correction.creeLe,
      titre: sujet.titre,
      slug: sujet.slug,
    })
    .from(correction)
    .innerJoin(sujet, eq(sujet.id, correction.sujetId))
    .where(and(eq(correction.id, id), eq(correction.userId, userId)))
    .limit(1);
  return c ?? null;
}

/** Supprime la correction et ses photos. */
export async function supprimerCorrection(db: Db, id: string, userId: string) {
  const [c] = await db
    .select({ pages: correction.pages })
    .from(correction)
    .where(and(eq(correction.id, id), eq(correction.userId, userId)))
    .limit(1);
  if (!c) return false;
  if (c.pages.length) await env.MEDIAS.delete(c.pages);
  await db.delete(correction).where(eq(correction.id, id));
  return true;
}

/**
 * Tâche planifiée : efface les photos de copie de plus de 30 jours (y compris celles de comptes
 * supprimés, retrouvées dans R2) et vide la liste des pages des corrections concernées.
 */
export async function effacerAnciennesPhotos(db: Db) {
  const limite = Date.now() - LIMITES_CORRECTION.jours * JOUR;
  let curseur: string | undefined;
  let effacees = 0;
  do {
    const liste = await env.MEDIAS.list({ prefix: "copies/", cursor: curseur, limit: 500 });
    const vieilles = liste.objects.filter((o) => o.uploaded.getTime() < limite).map((o) => o.key);
    if (vieilles.length) await env.MEDIAS.delete(vieilles);
    effacees += vieilles.length;
    curseur = liste.truncated ? liste.cursor : undefined;
  } while (curseur);
  await db
    .update(correction)
    .set({ pages: [] })
    .where(and(lt(correction.creeLe, new Date(limite)), sql`${correction.pages} != '[]'`));
  return effacees;
}
