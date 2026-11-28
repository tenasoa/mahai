import { data, Form, Link, redirect, useNavigation } from "react-router";

import type { Route } from "./+types/corriger.$id";
import type { MiseEnPage } from "./_app";
import { TexteFormules } from "~/components/document/Qcm";
import { dateCourte, EN_COURS, EtatQuestion } from "~/components/correction/Correction";
import { Button } from "~/components/ui/Button";
import { FormError } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { getDb } from "~/db/db.server";
import type { StatutCorrection } from "~/db/schema";
import { requireSession } from "~/lib/auth/session.server";
import { LIMITES_CORRECTION, nombreNote, resultatEnregistre } from "~/lib/correction/correction";
import { changerStatut, correctionDe, lancerCorrection, supprimerCorrection } from "~/lib/correction/correction.server";

export const handle: MiseEnPage = { large: true };

export function meta({ loaderData }: Route.MetaArgs) {
  const titre = { title: `Correction : ${loaderData?.titre ?? "copie"} — Mah.ai` };
  // Sans JavaScript comme avec, la page se recharge tant que la correction tourne.
  return loaderData && EN_COURS.includes(loaderData.statut) ? [titre, { httpEquiv: "refresh", content: "6" }] : [titre];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const session = await requireSession(request);
  const c = await correctionDe(getDb(), params.id, session.user.id);
  if (!c) throw new Response("Correction introuvable", { status: 404 });
  return { ...c, resultat: resultatEnregistre(c.resultat), pages: c.pages.length };
}

export async function action({ request, params }: Route.ActionArgs) {
  const session = await requireSession(request);
  const db = getDb();
  const intent = (await request.formData()).get("intent");
  if (intent === "supprimer") {
    await supprimerCorrection(db, params.id, session.user.id);
    throw redirect("/corriger");
  }
  if (intent === "relancer") {
    const c = await correctionDe(db, params.id, session.user.id);
    if (!c) throw new Response("Correction introuvable", { status: 404 });
    if (c.statut !== "echec") return null;
    if (!c.pages.length) return data({ erreur: "Les photos de cette copie ont été effacées : envoie-la de nouveau." }, { status: 400 });
    await changerStatut(db, c.id, "en_attente", { erreur: null });
    await lancerCorrection(c.id);
    return null;
  }
  return data({ erreur: "Action inconnue." }, { status: 400 });
}

const ETAPES: { statut: StatutCorrection; texte: string }[] = [
  { statut: "en_attente", texte: "Copie reçue" },
  { statut: "lecture", texte: "Lecture de l'écriture" },
  { statut: "correction", texte: "Correction question par question" },
];

export default function Correction({ loaderData: c, actionData }: Route.ComponentProps) {
  const navigation = useNavigation();
  const occupe = navigation.state !== "idle";
  const r = c.resultat;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link to="/corriger" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-medium text-ink-2 no-underline hover:text-ink">
          <Icon name="retour" size={16} />
          Mes corrections
        </Link>
        <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight lg:text-4xl">{c.titre}</h1>
        <p className="text-sm text-muted">Copie envoyée le {dateCourte(new Date(c.creeLe))}</p>
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="flex flex-col gap-5">
          {EN_COURS.includes(c.statut) ? (
            <section aria-live="polite" className="flex flex-col gap-4 rounded-card border-2 border-line p-5">
              <h2 className="text-lg font-bold">Correction en cours…</h2>
              <ol className="flex flex-col gap-2">
                {ETAPES.map((e) => {
                  const rang = EN_COURS.indexOf(c.statut);
                  const k = EN_COURS.indexOf(e.statut);
                  return (
                    <li key={e.statut} className={`flex items-center gap-2.5 text-sm ${k > rang ? "text-muted" : "font-medium"}`}>
                      <span
                        aria-hidden="true"
                        className={`flex size-6 items-center justify-center rounded-full ${k < rang ? "bg-juste" : k === rang ? "bg-ink text-white" : "bg-soft"}`}
                      >
                        {k < rang ? <Icon name="juste" size={14} /> : null}
                      </span>
                      {e.texte}
                      {k === rang ? <span className="sr-only">(en cours)</span> : null}
                    </li>
                  );
                })}
              </ol>
              <p className="text-sm text-muted">Compte une à deux minutes. Tu peux quitter la page : la correction continue.</p>
            </section>
          ) : null}

          {c.statut === "echec" ? (
            <section className="flex flex-col items-start gap-4 rounded-card border-2 border-line p-5">
              <FormError message={c.erreur ?? "La correction n'a pas pu aboutir."} />
              <FormError message={actionData?.erreur} />
              {c.pages ? (
                <Form method="post">
                  <Button type="submit" name="intent" value="relancer" disabled={occupe}>
                    Relancer la correction
                  </Button>
                </Form>
              ) : null}
            </section>
          ) : null}

          {c.statut === "terminee" && r ? (
            <>
              <section aria-labelledby="titre-note" className="flex flex-col gap-3 rounded-card bg-soft p-5 lg:p-6">
                <h2 id="titre-note" className="text-sm font-medium text-ink-2">
                  Note estimée
                </h2>
                <p className="text-5xl leading-none font-extrabold tabular-nums">
                  {nombreNote(r.note)}
                  {r.sur !== null ? <span className="text-2xl font-bold text-ink-2"> / {nombreNote(r.sur)}</span> : <span className="text-2xl font-bold"> pts</span>}
                </p>
                {!r.lisible ? (
                  <p role="alert" className="rounded-chip bg-a-revoir px-3 py-2 text-sm font-medium">
                    Ta copie a été difficile à lire ou ne semble pas correspondre au sujet : la note est peu fiable. Reprends les
                    photos plus nettes et bien éclairées.
                  </p>
                ) : null}
                {r.appreciation ? <p className="leading-relaxed text-ink-2">{r.appreciation}</p> : null}
                <p className="text-sm text-muted">
                  Correction faite par une IA : elle peut se tromper. Compare avec le{" "}
                  <Link to={`/sujets/${c.slug}`} className="font-medium text-ink underline underline-offset-4">
                    corrigé du sujet
                  </Link>
                  .
                </p>
              </section>

              <section aria-labelledby="titre-questions" className="flex flex-col gap-3">
                <h2 id="titre-questions" className="text-lg font-bold">
                  Question par question
                </h2>
                <ol className="flex flex-col gap-3">
                  {r.questions.map((q) => (
                    <li key={q.repere} className="flex flex-col gap-2.5 rounded-card border-2 border-line p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <span className="font-bold">{/^\d/.test(q.repere) ? `Question ${q.repere}` : q.repere}</span>
                          <EtatQuestion statut={q.statut} />
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                          {nombreNote(q.points)}
                          {q.sur !== null ? ` / ${nombreNote(q.sur)}` : ""} pt{(q.sur ?? q.points) > 1 ? "s" : ""}
                        </span>
                      </div>
                      {q.commentaire ? (
                        <p className="leading-relaxed">
                          <TexteFormules texte={q.commentaire} />
                        </p>
                      ) : null}
                      {q.correction && q.statut !== "juste" ? (
                        <p className="rounded-chip bg-soft px-3 py-2 text-sm leading-relaxed">
                          <span className="font-bold">Attendu : </span>
                          <TexteFormules texte={q.correction} />
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </section>
            </>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4">
          <section aria-labelledby="titre-copie" className="flex flex-col gap-3">
            <h2 id="titre-copie" className="text-base font-bold">
              Ma copie
            </h2>
            {c.pages ? (
              <ol className="grid grid-cols-3 gap-2 lg:grid-cols-2">
                {Array.from({ length: c.pages }, (_, k) => (
                  <li key={k}>
                    <a href={`/corriger/${c.id}/page/${k + 1}`} target="_blank" rel="noreferrer" className="flex flex-col gap-1 text-xs font-bold no-underline">
                      <img
                        src={`/corriger/${c.id}/page/${k + 1}`}
                        alt={`Page ${k + 1} de la copie`}
                        loading="lazy"
                        className="aspect-[3/4] w-full rounded-chip border-2 border-line object-cover"
                      />
                      Page {k + 1}
                    </a>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">Photos effacées ({LIMITES_CORRECTION.jours} jours après l'envoi).</p>
            )}
            {c.transcription?.length ? (
              <details className="rounded-card border-2 border-line p-4">
                <summary className="cursor-pointer text-sm font-bold">Ce que l'IA a lu</summary>
                <div className="mt-3 flex flex-col gap-3 text-sm leading-relaxed whitespace-pre-wrap text-ink-2">
                  {c.transcription.map((t, k) => (
                    <div key={k}>
                      <p className="font-bold text-ink">Page {k + 1}</p>
                      <TexteFormules texte={t} />
                    </div>
                  ))}
                </div>
              </details>
            ) : null}
          </section>
          {!EN_COURS.includes(c.statut) ? (
            <Form
              method="post"
              onSubmit={(e) => {
                if (!confirm("Supprimer cette correction et les photos de ta copie ?")) e.preventDefault();
              }}
            >
              <Button type="submit" name="intent" value="supprimer" variant="secondary" disabled={occupe}>
                Supprimer cette correction
              </Button>
            </Form>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
