import { env } from "cloudflare:workers";

import type { Route } from "./+types/corriger.$id.page.$n";
import { getDb } from "~/db/db.server";
import { requireSession } from "~/lib/auth/session.server";
import { correctionDe } from "~/lib/correction/correction.server";

/** Photo d'une page de copie : visible de son seul auteur, jamais mise en cache partagé. */
export async function loader({ request, params }: Route.LoaderArgs) {
  const session = await requireSession(request);
  const c = await correctionDe(getDb(), params.id, session.user.id);
  const cle = c?.pages[Number(params.n) - 1];
  const objet = cle ? await env.MEDIAS.get(cle) : null;
  if (!objet) throw new Response("Photo introuvable", { status: 404 });
  return new Response(objet.body, {
    headers: {
      "content-type": objet.httpMetadata?.contentType ?? "image/jpeg",
      "cache-control": "private, max-age=600",
      "x-content-type-options": "nosniff",
    },
  });
}
