import { desc, eq } from "drizzle-orm";

import type { Db } from "~/db/db.server";
import { sujet, telechargement, user } from "~/db/schema";
import { genererCode } from "./code";

/** Enregistre un téléchargement et renvoie son code (nouveau tirage en cas de collision). */
export async function creerTelechargement(db: Db, userId: string, sujetId: string) {
  for (let essai = 0; essai < 3; essai++) {
    const code = genererCode();
    const creeLe = new Date();
    const lignes = await db
      .insert(telechargement)
      .values({ id: crypto.randomUUID(), code, userId, sujetId, creeLe })
      .onConflictDoNothing({ target: telechargement.code })
      .returning({ code: telechargement.code });
    if (lignes.length) return { code, creeLe };
  }
  throw new Error("Impossible de tirer un code de téléchargement libre.");
}

const colonnes = {
  code: telechargement.code,
  creeLe: telechargement.creeLe,
  nom: user.name,
  email: user.email,
  sujetTitre: sujet.titre,
  sujetSlug: sujet.slug,
  sujetId: sujet.id,
};

/** Téléchargement d'un code déjà normalisé (`normaliserCode`), ou `null`. */
export async function telechargementParCode(db: Db, code: string) {
  const [ligne] = await db
    .select(colonnes)
    .from(telechargement)
    .innerJoin(user, eq(user.id, telechargement.userId))
    .innerJoin(sujet, eq(sujet.id, telechargement.sujetId))
    .where(eq(telechargement.code, code))
    .limit(1);
  return ligne ?? null;
}

/** Derniers téléchargements, du plus récent au plus ancien. */
export async function derniersTelechargements(db: Db, limite = 20) {
  return db
    .select(colonnes)
    .from(telechargement)
    .innerJoin(user, eq(user.id, telechargement.userId))
    .innerJoin(sujet, eq(sujet.id, telechargement.sujetId))
    .orderBy(desc(telechargement.creeLe))
    .limit(limite);
}
