import { Link } from "react-router";

import type { Route } from "./+types/contribuer";
import type { MiseEnPage } from "./_app";
import { dateCourte } from "~/components/correction/Correction";
import { ButtonLink } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { getDb } from "~/db/db.server";
import { requireAuteur } from "~/lib/auth/session.server";
import { ETATS, etatSujet, type EtatSujet } from "~/lib/catalogue/contribution";
import { sujetsDe } from "~/lib/catalogue/contribution.server";

export const handle: MiseEnPage = { large: true };

export function meta({}: Route.MetaArgs) {
  return [{ title: "Mes sujets — Mah.ai" }, { name: "robots", content: "noindex" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = await requireAuteur(request);
  const sujets = await sujetsDe(getDb(), session.user.id);
  return { sujets: sujets.map((s) => ({ ...s, etat: etatSujet(s) })) };
}

/** Ordre des groupes : ce qui attend l'auteur d'abord. */
const ORDRE: EtatSujet[] = ["renvoye", "brouillon", "soumis", "publie"];

const FOND: Record<EtatSujet, string> = {
  renvoye: "bg-a-revoir",
  brouillon: "bg-soft text-ink-2",
  soumis: "bg-soft text-ink-2",
  publie: "bg-juste",
};

export default function Contribuer({ loaderData }: Route.ComponentProps) {
  const { sujets } = loaderData;
  return (
    <div className="flex flex-col gap-6 lg:max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight lg:text-4xl">Mes sujets</h1>
          <p className="text-sm text-muted lg:max-w-xl">
            Écris tes sujets et leur corrigé, puis soumets-les : un modérateur les relit avant de les publier dans le
            catalogue, rubrique « Sujets libres ».
          </p>
        </div>
        <ButtonLink to="/contribuer/nouveau">Nouveau sujet</ButtonLink>
      </div>

      {sujets.length === 0 ? (
        <EmptyState title="Aucun sujet pour l'instant">
          <p>Ton premier sujet commence par « Nouveau sujet ». Tu peux l'enregistrer en brouillon autant de fois que tu veux.</p>
        </EmptyState>
      ) : (
        ORDRE.map((etat) => {
          const liste = sujets.filter((s) => s.etat === etat);
          if (!liste.length) return null;
          return (
            <section key={etat} aria-labelledby={`titre-${etat}`} className="flex flex-col gap-2">
              <h2 id={`titre-${etat}`} className="flex items-baseline gap-2 text-base font-bold">
                {ETATS[etat].nom}
                <span className="text-sm font-medium text-muted tabular-nums">{liste.length}</span>
              </h2>
              <ul className="flex flex-col divide-y-2 divide-line rounded-card border-2 border-line">
                {liste.map((s) => (
                  <li key={s.id}>
                    <Link to={`/contribuer/${s.id}`} className="flex items-center gap-3 px-4 py-3 no-underline hover:bg-soft">
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="line-clamp-2 font-bold">{s.titre}</span>
                        <span className="text-sm text-muted">
                          {s.examen}
                          {s.annee ? ` ${s.annee}` : ""} · {s.matiere} · modifié le {dateCourte(new Date(s.modifieLe))}
                        </span>
                        {etat === "renvoye" && s.noteModeration ? (
                          <span className="line-clamp-2 text-sm text-ink-2">Note : {s.noteModeration}</span>
                        ) : null}
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${FOND[etat]}`}>{ETATS[etat].nom}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
