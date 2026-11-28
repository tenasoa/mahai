import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { eq } from "drizzle-orm";

import { getDb } from "~/db/db.server";
import { correction, sujet } from "~/db/schema";
import {
  CONSIGNE_CORRECTION,
  CONSIGNE_LECTURE,
  MODELE,
  SCHEMA_RESULTAT,
  baremeSujet,
  demandeCorrection,
  lireJson,
  messageEchec,
  normaliserResultat,
  texteNumerote,
  texteReponse,
  totalSujet,
} from "~/lib/correction/correction";
import { changerStatut } from "~/lib/correction/correction.server";

/**
 * Traitement d'une copie (Cloudflare Workflow) : chaque page est lue par le modèle de vision,
 * puis la copie entière est corrigée d'après l'énoncé, le corrigé et le barème. Chaque étape est
 * rejouée en cas d'erreur passagère ; un échec définitif est enregistré pour l'élève.
 */

type Params = { id: string };

/** Base64 par tranches (une photo compressée fait quelques centaines de Ko). */
function base64(octets: Uint8Array): string {
  let binaire = "";
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(binaire);
}

const REPRISE = { retries: { limit: 2, delay: "15 seconds", backoff: "exponential" }, timeout: "5 minutes" } as const;

export class CorrectionCopie extends WorkflowEntrypoint<Env, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    const id = event.payload.id;
    const db = getDb();
    try {
      const pages = await step.do("préparer", async () => {
        const [c] = await db.select({ pages: correction.pages }).from(correction).where(eq(correction.id, id)).limit(1);
        if (!c) throw new Error("correction introuvable");
        await changerStatut(db, id, "lecture", { erreur: null });
        return c.pages;
      });

      const copie: string[] = [];
      for (const [k, cle] of pages.entries()) {
        copie.push(
          await step.do(`lire la page ${k + 1}`, REPRISE, async () => {
            const objet = await this.env.MEDIAS.get(cle);
            if (!objet) throw new Error("photo introuvable");
            const octets = new Uint8Array(await objet.arrayBuffer());
            const type = objet.httpMetadata?.contentType ?? "image/jpeg";
            const r = await this.env.AI.run(MODELE as keyof AiModels, {
              messages: [
                { role: "system", content: CONSIGNE_LECTURE },
                {
                  role: "user",
                  content: [
                    { type: "text", text: `Page ${k + 1} sur ${pages.length}.` },
                    { type: "image_url", image_url: { url: `data:${type};base64,${base64(octets)}` } },
                  ],
                },
              ],
              max_tokens: 4000,
              temperature: 0,
              chat_template_kwargs: { enable_thinking: false },
            } as never);
            return texteReponse(r).trim();
          }),
        );
      }

      if (copie.every((t) => !t || /^\[pas de copie\]$/i.test(t))) throw new Error("pas de copie");

      // Le sujet passe en texte numéroté (sérialisable, et c'est ce que lit le modèle).
      const contexte = await step.do("enregistrer la lecture", async () => {
        const [c] = await db
          .select({ serieId: correction.serieId, titre: sujet.titre, enonce: sujet.enonce, corrige: sujet.corrige })
          .from(correction)
          .innerJoin(sujet, eq(sujet.id, correction.sujetId))
          .where(eq(correction.id, id))
          .limit(1);
        if (!c) throw new Error("sujet introuvable");
        await changerStatut(db, id, "correction", { transcription: copie });
        return {
          titre: c.titre,
          enonce: texteNumerote(c.enonce, c.serieId),
          corrige: texteNumerote(c.corrige, c.serieId, false),
          bareme: baremeSujet(c.enonce, c.serieId),
          total: totalSujet(c.enonce, c.serieId),
        };
      });
      const { bareme, total } = contexte;

      const resultat = await step.do("corriger", REPRISE, async () => {
        const r = await this.env.AI.run(MODELE as keyof AiModels, {
          messages: [
            { role: "system", content: CONSIGNE_CORRECTION },
            {
              role: "user",
              content: demandeCorrection({ ...contexte, copie }),
            },
          ],
          response_format: { type: "json_schema", json_schema: SCHEMA_RESULTAT },
          max_tokens: 8000,
          temperature: 0.2,
        } as never);
        const texte = texteReponse(r);
        const resultat = normaliserResultat(lireJson(texte), bareme, total);
        if (!resultat) throw new Error(`réponse de correction illisible : ${texte.slice(0, 200)}`);
        return resultat;
      });

      await step.do("enregistrer le résultat", async () => {
        await changerStatut(db, id, "terminee", { resultat });
      });
    } catch (e) {
      console.error("correction", id, e);
      await step.do("signaler l'échec", async () => {
        await changerStatut(db, id, "echec", { erreur: messageEchec(e) });
      });
    }
  }
}
