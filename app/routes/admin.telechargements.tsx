import { Form, Link } from "react-router";

import type { Route } from "./+types/admin.telechargements";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { getDb } from "~/db/db.server";
import { requireEditeur } from "~/lib/auth/session.server";
import { afficherCode, dateHeure, normaliserCode } from "~/lib/telechargement/code";
import { derniersTelechargements, telechargementParCode } from "~/lib/telechargement/telechargement.server";

/**
 * Retrouver un PDF partagé : le code imprimé dans le filigrane donne le compte, le sujet, la date
 * et l'heure. L'adresse e-mail n'est montrée qu'au rôle admin.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const session = await requireEditeur(request);
  const admin = session.user.role === "admin";
  const db = getDb();
  const saisie = (new URL(request.url).searchParams.get("code") ?? "").trim().slice(0, 40);
  const code = saisie ? normaliserCode(saisie) : null;

  const presenter = (t: NonNullable<Awaited<ReturnType<typeof telechargementParCode>>>) => ({
    code: afficherCode(t.code),
    quand: dateHeure(t.creeLe),
    nom: t.nom,
    email: admin ? t.email : null,
    sujetTitre: t.sujetTitre,
    sujetSlug: t.sujetSlug,
    sujetId: t.sujetId,
  });

  const trouve = code ? await telechargementParCode(db, code) : null;
  const derniers = await derniersTelechargements(db);
  return {
    saisie,
    invalide: Boolean(saisie) && code === null,
    cherche: code !== null,
    resultat: trouve ? presenter(trouve) : null,
    derniers: derniers.map(presenter),
  };
}

export function meta({}: Route.MetaArgs) {
  return [{ title: "Téléchargements — Admin Mah.ai" }, { name: "robots", content: "noindex" }];
}

type Ligne = Route.ComponentProps["loaderData"]["derniers"][number];

function Fiche({ t }: { t: Ligne }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 rounded-card border-2 border-ink p-5 text-sm sm:grid-cols-2">
      <div className="flex flex-col">
        <dt className="text-xs text-muted">Code</dt>
        <dd className="font-mono text-base font-bold">{t.code}</dd>
      </div>
      <div className="flex flex-col">
        <dt className="text-xs text-muted">Téléchargé le</dt>
        <dd className="font-bold">{t.quand}</dd>
      </div>
      <div className="flex flex-col">
        <dt className="text-xs text-muted">Compte</dt>
        <dd className="font-bold">
          {t.nom}
          {t.email ? <span className="block font-normal text-ink-2">{t.email}</span> : null}
        </dd>
      </div>
      <div className="flex flex-col">
        <dt className="text-xs text-muted">Sujet</dt>
        <dd className="flex flex-col font-bold">
          {t.sujetTitre}
          <span className="flex gap-3 text-sm font-medium">
            <Link to={`/sujets/${t.sujetSlug}`} className="underline underline-offset-4">
              Voir
            </Link>
            <Link to={`/admin/sujets/${t.sujetId}`} className="underline underline-offset-4">
              Modifier
            </Link>
          </span>
        </dd>
      </div>
    </dl>
  );
}

export default function AdminTelechargements({ loaderData }: Route.ComponentProps) {
  const { saisie, invalide, cherche, resultat, derniers } = loaderData;
  return (
    <>
      <h1 className="text-[2rem] leading-none font-extrabold tracking-tight">Téléchargements</h1>
      <p className="max-w-prose text-sm text-ink-2">
        Chaque « Enregistrer en PDF » imprime un code dans le filigrane du sujet. Saisis-le pour
        savoir qui l'a téléchargé, et quand.
      </p>

      <Form method="get" key={saisie} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          Code du filigrane
          <input
            type="search"
            name="code"
            defaultValue={saisie}
            placeholder="ABCD-EFGH"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={40}
            className="h-12 w-60 rounded-full border-2 border-control bg-soft px-4 font-mono text-base uppercase outline-none focus:border-ink"
          />
        </label>
        <Button type="submit">Chercher</Button>
      </Form>

      {invalide ? (
        <p role="alert" className="rounded-card bg-a-revoir px-5 py-3.5 text-sm">
          Un code compte 8 caractères (lettres et chiffres, sans 0, O, 1 ni I), par exemple ABCD-EFGH.
        </p>
      ) : cherche && !resultat ? (
        <EmptyState title="Aucun téléchargement avec ce code">
          <p>Vérifie la saisie : le code figure dans le filigrane et en pied de page du PDF.</p>
        </EmptyState>
      ) : resultat ? (
        <section aria-label="Résultat" className="flex flex-col gap-2">
          <Fiche t={resultat} />
        </section>
      ) : null}

      <section aria-labelledby="titre-derniers" className="flex flex-col gap-3">
        <h2 id="titre-derniers" className="text-base font-bold">
          Derniers téléchargements
        </h2>
        {derniers.length === 0 ? (
          <EmptyState title="Aucun téléchargement pour l'instant">
            <p>Les PDF enregistrés depuis la page d'un sujet apparaîtront ici.</p>
          </EmptyState>
        ) : (
          <ul className="flex flex-col divide-y-2 divide-line rounded-card border-2 border-line text-sm">
            {derniers.map((t) => (
              <li key={t.code}>
                <Link to={`?code=${t.code}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 hover:bg-soft">
                  <span className="font-mono font-bold">{t.code}</span>
                  <span className="min-w-0 flex-1 font-medium">{t.sujetTitre}</span>
                  <span className="text-muted">{t.nom}</span>
                  <span className="text-muted tabular-nums">{t.quand}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
