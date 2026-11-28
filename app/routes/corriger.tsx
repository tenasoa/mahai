import { data, Form, Link, redirect, useNavigation } from "react-router";

import type { Route } from "./+types/corriger";
import type { MiseEnPage } from "./_app";
import { ChoixPhotos } from "~/components/correction/ChoixPhotos";
import { dateCourte, EtatCorrection } from "~/components/correction/Correction";
import { Button, ButtonLink } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { FormError } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { getDb } from "~/db/db.server";
import type { StatutCorrection } from "~/db/schema";
import { getSession, requireSession } from "~/lib/auth/session.server";
import { chargerListes, chercherSujets, sujetPublie } from "~/lib/catalogue/catalogue.server";
import { motsRecherche } from "~/lib/contenu/texte";
import { LIMITES_CORRECTION, resultatEnregistre, type ResultatCorrection } from "~/lib/correction/correction";
import { correctionsDe, creerCorrection, lirePhotos, quotaRestant } from "~/lib/correction/correction.server";

export const handle: MiseEnPage = { large: true };

export function meta({}: Route.MetaArgs) {
  return [{ title: "Corriger ma copie — Mah.ai" }];
}

const ETAPES = [
  { titre: "Choisis le sujet", texte: "Celui que tu as traité, avec son corrigé.", tuile: "bg-maths" },
  { titre: "Prends ta copie en photo", texte: "Une photo par page, même manuscrite.", tuile: "bg-histoire" },
  { titre: "Revois tes erreurs", texte: "Question par question, avec une note estimée.", tuile: "bg-svt" },
];

export async function loader({ request }: Route.LoaderArgs) {
  const session = await getSession(request);
  const url = new URL(request.url);
  if (!session) return { connecte: false as const, suite: url.pathname + url.search };
  const db = getDb();
  const params = url.searchParams;
  const q = (params.get("q") ?? "").slice(0, 120);
  const slug = params.get("sujet");
  const userId = session.user.id;

  const [quota, historique, listes] = await Promise.all([quotaRestant(db, userId), correctionsDe(db, userId), chargerListes(db)]);
  const nomMatiere = new Map(listes.matieres.map((m) => [m.id, m.nom]));
  const nomExamen = new Map(listes.examens.map((e) => [e.id, e.nom]));
  const nomSerie = new Map(listes.series.map((s) => [s.id, s.nom]));
  const decrire = (s: { matiereId: string; examenId: string; annee: number | null }) =>
    [nomMatiere.get(s.matiereId), nomExamen.get(s.examenId), s.annee].filter(Boolean).join(" · ");

  const s = slug ? await sujetPublie(db, slug) : null;
  const choisi =
    s && s.corrige
      ? {
          slug: s.slug,
          titre: s.titre,
          description: decrire(s),
          series: s.series.map((x) => ({ id: x.serieId, nom: nomSerie.get(x.serieId) ?? x.serieId })),
        }
      : null;
  const trouves = choisi
    ? []
    : (await chercherSujets(db, { mots: motsRecherche(q), corrige: true, page: 0 })).sujets
        .slice(0, 8)
        .map((x) => ({ slug: x.slug, titre: x.titre, description: decrire(x) }));

  const illimite = session.user.role === "admin";
  return {
    connecte: true as const,
    q,
    choisi,
    introuvable: Boolean(slug) && !choisi,
    trouves,
    restantes: Math.min(illimite ? LIMITES_CORRECTION.parJour : quota.eleve, quota.site),
    siteComplet: quota.site === 0,
    illimite,
    historique: historique.map((h) => ({ ...h, resultat: resultatEnregistre(h.resultat) })),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const session = await requireSession(request);
  const db = getDb();
  const f = await request.formData();
  const s = await sujetPublie(db, String(f.get("sujet") ?? ""));
  if (!s || !s.corrige) return data({ erreur: "Ce sujet n'existe pas ou n'a pas de corrigé." }, { status: 400 });

  const quota = await quotaRestant(db, session.user.id);
  if (quota.site === 0 || (quota.eleve === 0 && session.user.role !== "admin")) {
    return data({ erreur: "Tu as atteint la limite de corrections pour aujourd'hui. Reviens demain." }, { status: 429 });
  }

  const serie = String(f.get("serie") ?? "");
  const serieId = s.series.some((x) => x.serieId === serie) ? serie : s.series.length === 1 ? s.series[0]!.serieId : null;
  if (s.series.length > 1 && !serieId) return data({ erreur: "Choisis ta série : le barème en dépend." }, { status: 400 });

  const photos = await lirePhotos(f.getAll("pages"));
  if (typeof photos === "string") return data({ erreur: photos }, { status: 400 });

  const id = await creerCorrection(db, { userId: session.user.id, sujetId: s.id, serieId, photos });
  throw redirect(`/corriger/${id}`);
}

export default function Corriger({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-10">
      <div className="flex flex-col gap-5">
        <h1 className="text-[2rem] leading-none font-extrabold tracking-tight lg:text-4xl">Corriger ma copie</h1>
        <p className="text-[17px] leading-relaxed text-ink-2">
          Fais ton sujet sur papier, comme le jour de l'examen, puis donne ta copie à l'IA : elle la corrige avec le
          corrigé et le barème du sujet.
        </p>
        <ol className={`flex flex-col gap-2.5 ${loaderData.connecte ? "max-lg:hidden" : ""}`}>
          {ETAPES.map((e, i) => (
            <li key={e.titre} className="flex items-center gap-3.5 rounded-card bg-soft p-3 lg:p-4">
              <span className={`${e.tuile} flex size-12 shrink-0 items-center justify-center rounded-[14px] text-lg font-extrabold`}>
                {i + 1}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-base font-bold">{e.titre}</span>
                <span className="text-sm text-muted">{e.texte}</span>
              </span>
            </li>
          ))}
        </ol>
        {loaderData.connecte ? <Historique lignes={loaderData.historique} /> : null}
      </div>

      {loaderData.connecte ? (
        <div className="flex flex-col gap-4 max-lg:order-first max-lg:mt-[-0.5rem]">
          {loaderData.choisi ? (
            <Envoi
              sujet={loaderData.choisi}
              restantes={loaderData.restantes}
              siteComplet={loaderData.siteComplet}
              illimite={loaderData.illimite}
              erreur={actionData?.erreur}
            />
          ) : (
            <Choix q={loaderData.q} trouves={loaderData.trouves} introuvable={loaderData.introuvable} />
          )}
        </div>
      ) : (
        <EmptyState
          title="Connecte-toi pour envoyer ta copie"
          action={<ButtonLink to={`/connexion?suite=${encodeURIComponent(loaderData.suite)}`}>Se connecter</ButtonLink>}
        >
          <p>
            Tes copies et leurs corrections restent dans ton compte : toi seul les vois. Les photos sont effacées au bout
            de {LIMITES_CORRECTION.jours} jours.
          </p>
        </EmptyState>
      )}
    </div>
  );
}

type SujetCourt = { slug: string; titre: string; description: string };

function Choix({ q, trouves, introuvable }: { q: string; trouves: SujetCourt[]; introuvable: boolean }) {
  return (
    <section aria-labelledby="titre-choix" className="flex flex-col gap-4 rounded-card border-2 border-line p-5 lg:p-6">
      <h2 id="titre-choix" className="text-lg font-bold">
        Quel sujet as-tu traité ?
      </h2>
      {introuvable ? <FormError message="Ce sujet n'existe pas ou n'a pas encore de corrigé." /> : null}
      <Form method="get" className="flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Chercher un sujet
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="BAC 2024 maths, BEPC physique…"
          className="min-h-12 min-w-0 flex-1 rounded-full border-2 border-control bg-soft px-5 text-base outline-none focus:border-ink"
        />
        <Button type="submit" variant="secondary" className="px-4" aria-label="Chercher">
          <Icon name="recherche" size={20} />
        </Button>
      </Form>
      {trouves.length ? (
        <ul className="flex flex-col">
          {trouves.map((s) => (
            <li key={s.slug} className="border-t-2 border-line first:border-t-0">
              <Link
                to={`/corriger?sujet=${encodeURIComponent(s.slug)}`}
                className="flex items-center justify-between gap-3 rounded-chip px-2 py-3 no-underline hover:bg-soft"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold">{s.titre}</span>
                  <span className="text-sm text-muted">{s.description}</span>
                </span>
                <Icon name="suivant" size={18} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          {q ? "Aucun sujet corrigé ne correspond à ta recherche." : "Aucun sujet corrigé pour l'instant."}
        </p>
      )}
      <p className="text-sm text-muted">Seuls les sujets qui ont un corrigé peuvent être corrigés par l'IA.</p>
    </section>
  );
}

function Envoi({
  sujet,
  restantes,
  siteComplet,
  illimite,
  erreur,
}: {
  sujet: SujetCourt & { series: { id: string; nom: string }[] };
  restantes: number;
  siteComplet: boolean;
  illimite: boolean;
  erreur?: string;
}) {
  const navigation = useNavigation();
  const envoi = navigation.state !== "idle" && navigation.formMethod === "POST";
  return (
    <section aria-labelledby="titre-envoi" className="flex flex-col gap-5 rounded-card border-2 border-line p-5 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm text-muted">Sujet traité</span>
          <h2 id="titre-envoi" className="text-lg leading-snug font-bold">
            {sujet.titre}
          </h2>
          <span className="text-sm text-muted">{sujet.description}</span>
        </div>
        <Link to="/corriger" className="min-h-11 shrink-0 rounded-full px-3 py-2.5 text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-ink">
          Changer
        </Link>
      </div>

      {restantes === 0 ? (
        <EmptyState title="Limite du jour atteinte">
          <p>
            {siteComplet
              ? "Beaucoup de copies ont été corrigées aujourd'hui : le service reprend demain."
              : `Tu peux faire corriger ${LIMITES_CORRECTION.parJour} copies par jour. Reviens demain.`}
          </p>
        </EmptyState>
      ) : (
        <Form method="post" encType="multipart/form-data" className="flex flex-col gap-5">
          <input type="hidden" name="sujet" value={sujet.slug} />
          {sujet.series.length > 1 ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="serie" className="text-sm font-medium">
                Ta série
              </label>
              <select
                id="serie"
                name="serie"
                required
                defaultValue=""
                className="min-h-13 rounded-full border-2 border-control bg-soft px-5 text-base outline-none focus:border-ink"
              >
                <option value="" disabled>
                  Choisir…
                </option>
                {sujet.series.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nom}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pages" className="text-sm font-medium">
              Photos de ta copie
            </label>
            <p id="pages-aide" className="text-sm text-muted">
              Une photo par page, dans l'ordre, bien à plat et éclairée. {LIMITES_CORRECTION.pages} pages au maximum.
            </p>
            <ChoixPhotos id="pages" aideId="pages-aide" />
          </div>
          <FormError message={erreur} />
          <div className="flex flex-col gap-2">
            <Button type="submit" disabled={envoi} className="self-start">
              {envoi ? "Envoi…" : "Envoyer ma copie"}
            </Button>
            <p className="text-sm text-muted">
              {illimite ? "" : `Encore ${restantes} correction${restantes > 1 ? "s" : ""} aujourd'hui. `}
              Tes photos restent privées et sont effacées au bout de {LIMITES_CORRECTION.jours} jours.
            </p>
          </div>
        </Form>
      )}
    </section>
  );
}

type LigneHistorique = { id: string; statut: StatutCorrection; resultat: ResultatCorrection | null; creeLe: Date; titre: string };

function Historique({ lignes }: { lignes: LigneHistorique[] }) {
  return (
    <section aria-labelledby="titre-historique" className="flex flex-col gap-2">
      <h2 id="titre-historique" className="text-base font-bold">
        Mes corrections
      </h2>
      {lignes.length ? (
        <ul className="flex flex-col">
          {lignes.map((c) => (
            <li key={c.id} className="border-t-2 border-line first:border-t-0">
              <Link to={`/corriger/${c.id}`} className="flex items-center justify-between gap-3 rounded-chip px-2 py-3 no-underline hover:bg-soft">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-bold">{c.titre}</span>
                  <span className="text-sm text-muted">{dateCourte(new Date(c.creeLe))}</span>
                </span>
                <EtatCorrection statut={c.statut} resultat={c.resultat} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Tes copies corrigées apparaîtront ici.</p>
      )}
    </section>
  );
}
