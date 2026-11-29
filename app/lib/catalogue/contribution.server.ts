/**
 * Espace contributeur côté serveur : sujets d'un auteur, soumission et relecture, demandes pour
 * devenir contributeur et rôles donnés par l'admin.
 */
import { and, asc, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";

import type { Db } from "~/db/db.server";
import { demandeContributeur, examen, matiere, sujet, user } from "~/db/schema";
import type { RoleContribution } from "./contribution";
import { sujetPourEdition } from "./catalogue.server";

const maintenant = sql`cast(unixepoch('subsecond') * 1000 as integer)`;

/* ---------- Sujets d'un auteur ---------- */

export async function sujetsDe(db: Db, auteurId: string) {
  return db
    .select({
      id: sujet.id,
      slug: sujet.slug,
      titre: sujet.titre,
      statut: sujet.statut,
      moderation: sujet.moderation,
      noteModeration: sujet.noteModeration,
      annee: sujet.annee,
      examen: examen.nom,
      matiere: matiere.nom,
      modifieLe: sujet.modifieLe,
    })
    .from(sujet)
    .innerJoin(examen, eq(examen.id, sujet.examenId))
    .innerJoin(matiere, eq(matiere.id, sujet.matiereId))
    .where(eq(sujet.auteurId, auteurId))
    .orderBy(desc(sujet.modifieLe))
    .limit(200);
}

/** Le sujet, seulement s'il appartient à cet auteur. */
export async function sujetDeAuteur(db: Db, id: string, auteurId: string) {
  const s = await sujetPourEdition(db, id);
  return s && s.auteurId === auteurId ? s : null;
}

export async function soumettre(db: Db, id: string) {
  await db
    .update(sujet)
    .set({ moderation: "soumis", noteModeration: null, soumisLe: maintenant })
    .where(and(eq(sujet.id, id), eq(sujet.statut, "brouillon")));
}

/** L'auteur reprend un sujet soumis pour le modifier encore. */
export async function retirerSoumission(db: Db, id: string) {
  await db
    .update(sujet)
    .set({ moderation: null, soumisLe: null })
    .where(and(eq(sujet.id, id), eq(sujet.moderation, "soumis")));
}

/** Le modérateur renvoie le sujet à son auteur avec ce qu'il faut changer. */
export async function renvoyer(db: Db, id: string, note: string) {
  await db
    .update(sujet)
    .set({ moderation: "renvoye", noteModeration: note, soumisLe: null })
    .where(and(eq(sujet.id, id), eq(sujet.moderation, "soumis")));
}

/* ---------- Relecture ---------- */

/** Sujets qui attendent un modérateur, les plus anciens d'abord. */
export async function fileModeration(db: Db) {
  return db
    .select({
      id: sujet.id,
      titre: sujet.titre,
      annee: sujet.annee,
      examen: examen.nom,
      matiere: matiere.nom,
      auteur: user.name,
      soumisLe: sujet.soumisLe,
    })
    .from(sujet)
    .innerJoin(examen, eq(examen.id, sujet.examenId))
    .innerJoin(matiere, eq(matiere.id, sujet.matiereId))
    .leftJoin(user, eq(user.id, sujet.auteurId))
    .where(eq(sujet.moderation, "soumis"))
    .orderBy(asc(sujet.soumisLe))
    .limit(200);
}

export async function nombreASoumettre(db: Db) {
  const [r] = await db.select({ n: count() }).from(sujet).where(eq(sujet.moderation, "soumis"));
  return r?.n ?? 0;
}

export async function nomAuteur(db: Db, auteurId: string | null) {
  if (!auteurId) return null;
  const [r] = await db.select({ nom: user.name, role: user.role }).from(user).where(eq(user.id, auteurId)).limit(1);
  return r ?? null;
}

/* ---------- Devenir contributeur ---------- */

export async function demandeDe(db: Db, userId: string) {
  const [d] = await db.select().from(demandeContributeur).where(eq(demandeContributeur.userId, userId)).limit(1);
  return d ?? null;
}

export async function creerDemande(db: Db, userId: string, message: string) {
  await db
    .insert(demandeContributeur)
    .values({ userId, message })
    .onConflictDoUpdate({ target: demandeContributeur.userId, set: { message, creeLe: maintenant } });
}

export async function demandesEnAttente(db: Db) {
  return db
    .select({
      userId: demandeContributeur.userId,
      message: demandeContributeur.message,
      creeLe: demandeContributeur.creeLe,
      nom: user.name,
      email: user.email,
      role: user.role,
    })
    .from(demandeContributeur)
    .innerJoin(user, eq(user.id, demandeContributeur.userId))
    .orderBy(asc(demandeContributeur.creeLe));
}

export async function supprimerDemande(db: Db, userId: string) {
  await db.delete(demandeContributeur).where(eq(demandeContributeur.userId, userId));
}

/** Comptes qui écrivent des sujets (hors modérateurs et admins), avec leur nombre de sujets. */
export async function contributeurs(db: Db) {
  const nombre = db
    .select({ auteurId: sujet.auteurId, n: count().as("n") })
    .from(sujet)
    .where(isNotNull(sujet.auteurId))
    .groupBy(sujet.auteurId)
    .as("nombre");
  return db
    .select({ id: user.id, nom: user.name, email: user.email, role: user.role, sujets: sql<number>`coalesce(${nombre.n}, 0)` })
    .from(user)
    .leftJoin(nombre, eq(nombre.auteurId, user.id))
    .where(inArray(user.role, ["contributeur", "etablissement"]))
    .orderBy(asc(user.name));
}

export async function compteParEmail(db: Db, email: string) {
  const [r] = await db
    .select({ id: user.id, nom: user.name, email: user.email, role: user.role })
    .from(user)
    .where(eq(sql`lower(${user.email})`, email.trim().toLowerCase()))
    .limit(1);
  return r ?? null;
}

/**
 * Change le rôle d'un compte entre élève, contributeur et établissement. Un modérateur ou un
 * admin n'est jamais modifié ici. Renvoie `false` si le compte n'a pas été changé.
 */
export async function changerRoleContribution(db: Db, userId: string, role: RoleContribution) {
  const r = await db
    .update(user)
    .set({ role })
    .where(and(eq(user.id, userId), inArray(user.role, ["eleve", "contributeur", "etablissement"])))
    .returning({ id: user.id });
  if (r.length && role !== "eleve") await supprimerDemande(db, userId);
  return r.length > 0;
}
