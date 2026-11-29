import { Form, Link, useSubmit } from "react-router";

import type { Route } from "./+types/aide.editeur";
import type { MiseEnPage } from "./_app";
import { RenduDocument } from "~/components/document/RenduDocument";
import { Button } from "~/components/ui/Button";
import { Kbd } from "~/components/ui/Kbd";
import { getDb } from "~/db/db.server";
import { FAMILLES, FICHES, MEDIAS_DEMO, fichesDe, fichesPour, type FamilleId, type FicheOutil } from "~/lib/aide/editeur";
import { chargerListes } from "~/lib/catalogue/catalogue.server";
import { nettoyerDocument } from "~/lib/document/nettoyer";
import { OUTILS, outilsActifs } from "~/lib/document/outils";

export const handle: MiseEnPage = { large: true };

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Aide de l'éditeur de sujets — Mah.ai" },
    { name: "description", content: "Chaque outil de l'éditeur de sujets de Mah.ai, avec des exemples dessinés." },
  ];
}

/** Matières et leurs profils d'outils (`null` = tous), pour le filtre et les mentions « Activé pour ». */
export async function loader({ request }: Route.LoaderArgs) {
  const { matieres } = await chargerListes(getDb());
  const demandee = new URL(request.url).searchParams.get("matiere");
  const liste = matieres.map((m) => ({ id: m.id, nom: m.nom, outils: outilsActifs(m.outils) as string[] }));
  return { matieres: liste, choisie: liste.find((m) => m.id === demandee)?.id ?? null };
}

/** Pastille de couleur des familles (jetons des matières). */
const COULEUR_FAMILLE: Record<FamilleId, string> = {
  bases: "bg-line",
  documents: "bg-francais",
  maths: "bg-maths",
  physique: "bg-physique",
  technique: "bg-turquoise",
  svt: "bg-svt",
  histoire: "bg-histoire",
};

type MatiereAide = Route.ComponentProps["loaderData"]["matieres"][number];

export default function AideEditeur({ loaderData }: Route.ComponentProps) {
  const { matieres, choisie } = loaderData;
  const matiere = matieres.find((m) => m.id === choisie) ?? null;
  const fiches = matiere ? fichesPour(matiere.outils) : FICHES;
  const familles = FAMILLES.filter((f) => fichesDe(f.id, fiches).length > 0);
  const submit = useSubmit();

  return (
    <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-12">
      <Sommaire familles={familles} fiches={fiches} classe="hidden lg:sticky lg:top-8 lg:flex lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto" />

      <article className="flex min-w-0 flex-col gap-8 lg:max-w-3xl">
        <header className="flex flex-col gap-3">
          <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight lg:text-4xl">Aide de l'éditeur</h1>
          <p className="text-base leading-relaxed text-ink-2">
            Chaque outil de l'éditeur de sujets : à quoi il sert, comment l'insérer, ce que demande son dialogue et les
            pièges à éviter. Les exemples sont dessinés par la même lecture que les sujets du catalogue.
          </p>
          <p className="rounded-card bg-soft px-4 py-3 text-sm text-ink-2">
            Les exemples de cette page sont des <strong>démonstrations</strong> : ils ne font pas partie du catalogue, et
            les valeurs marquées « fictives » sont inventées.
          </p>
        </header>

        <section aria-labelledby="commencer" className="flex flex-col gap-3">
          <h2 id="commencer" className="text-xl font-bold">
            Pour commencer
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-base leading-relaxed text-ink-2">
            <li>
              Dans le texte, tapez <Kbd>/</Kbd> puis quelques lettres (« /graph », « /karn ») : la liste des outils se
              filtre, <Kbd>Entrée</Kbd> insère le premier. Le bouton <strong>Insérer…</strong> de la barre d'outils donne
              la même liste, au doigt sur téléphone.
            </li>
            <li>
              La liste dépend de la <strong>matière</strong> du sujet : chaque matière a son profil d'outils, réglé par
              l'administration. Les outils « Toujours disponibles » sont proposés partout.
            </li>
            <li>
              Un bloc inséré alors qu'un autre est sélectionné se place après lui, sans le remplacer. Le bouton
              « Modifier » d'un bloc dessiné (ou un double-clic sur le dessin) rouvre son dialogue.
            </li>
            <li>Gardez l'aperçu ouvert : ce qu'il montre est exactement ce que lira l'élève, sur ordinateur comme sur téléphone.</li>
          </ul>
        </section>

        <Form
          method="get"
          className="flex flex-col gap-2 rounded-card border-2 border-line p-4 sm:flex-row sm:items-end sm:gap-3"
          onChange={(e) => submit(e.currentTarget, { preventScrollReset: true, replace: true })}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label htmlFor="aide-matiere" className="text-sm font-medium">
              Outils d'une matière
            </label>
            <select
              id="aide-matiere"
              name="matiere"
              defaultValue={choisie ?? ""}
              className="min-h-12 w-full min-w-0 rounded-full border-2 border-control bg-soft px-4 text-base"
            >
              <option value="">Toutes les matières</option>
              {matieres.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nom}
                </option>
              ))}
            </select>
          </div>
          {/* Sans JavaScript, le bouton envoie le choix ; avec, le changement suffit. */}
          <Button type="submit" variant="secondary">
            Afficher
          </Button>
        </Form>
        {matiere ? (
          <p role="status" className="-mt-5 text-sm text-muted">
            {matiere.outils.length === OUTILS.length
              ? `${matiere.nom} : tous les outils de l'éditeur.`
              : `${matiere.nom} : ${matiere.outils.length} outil${matiere.outils.length > 1 ? "s" : ""} sur ${OUTILS.length}, plus les outils toujours disponibles.`} <Link to="/aide/editeur" className="font-medium text-ink underline underline-offset-4">Tout afficher</Link>
          </p>
        ) : null}

        <Sommaire familles={familles} fiches={fiches} replie classe="lg:hidden" />

        {familles.map((famille) => (
          <section key={famille.id} aria-labelledby={`famille-${famille.id}`} className="flex flex-col gap-6">
            <h2 id={`famille-${famille.id}`} className="flex items-center gap-3 border-b-2 border-line pb-2 text-2xl font-extrabold tracking-tight">
              <span aria-hidden="true" className={`size-4 shrink-0 rounded-[5px] ${COULEUR_FAMILLE[famille.id]}`} />
              {famille.nom}
            </h2>
            {fichesDe(famille.id, fiches).map((fiche) => (
              <Fiche key={fiche.id} fiche={fiche} matieres={matieres} />
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}

function Sommaire({
  familles,
  fiches,
  classe,
  replie = false,
}: {
  familles: (typeof FAMILLES)[number][];
  fiches: FicheOutil[];
  classe: string;
  replie?: boolean;
}) {
  const liste = (
    <ol className="flex flex-col gap-3">
      {familles.map((f) => (
        <li key={f.id} className="flex flex-col gap-1">
          <a href={`#famille-${f.id}`} className="flex items-center gap-2 text-sm font-bold">
            <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-[3px] ${COULEUR_FAMILLE[f.id]}`} />
            {f.nom}
          </a>
          <ul className="flex flex-col border-l-2 border-line pl-3">
            {fichesDe(f.id, fiches).map((fiche) => (
              <li key={fiche.id}>
                <a href={`#outil-${fiche.id}`} className="block py-1 text-sm text-muted hover:text-ink">
                  {fiche.titre}
                </a>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
  if (replie) {
    return (
      <details className={`rounded-card border-2 border-line ${classe}`}>
        <summary className="flex min-h-12 cursor-pointer items-center px-4 text-base font-bold">Sommaire</summary>
        <nav aria-label="Sommaire" className="px-4 pb-4">
          {liste}
        </nav>
      </details>
    );
  }
  return (
    <nav aria-label="Sommaire des outils" className={`flex-col gap-3 ${classe}`}>
      <p className="text-xs font-bold tracking-wide text-muted uppercase">Outils</p>
      {liste}
    </nav>
  );
}

/** Matières dont le profil propose l'outil ; « toutes » si aucune ne l'a retiré. */
function activePour(fiche: FicheOutil, matieres: MatiereAide[]): string | null {
  if (!matieres.length) return null;
  if (fiche.outil === null) return "toutes les matières";
  const avec = matieres.filter((m) => m.outils.includes(fiche.outil!));
  if (avec.length === matieres.length) return "toutes les matières";
  if (!avec.length) return "aucune matière pour l'instant";
  // Liste la plus courte : celles qui l'ont, ou celles qui ne l'ont pas.
  if (avec.length > matieres.length / 2) {
    return `toutes les matières sauf ${matieres.filter((m) => !avec.includes(m)).map((m) => m.nom).join(", ")}`;
  }
  return avec.map((m) => m.nom).join(", ");
}

function Fiche({ fiche, matieres }: { fiche: FicheOutil; matieres: MatiereAide[] }) {
  const pour = activePour(fiche, matieres);
  return (
    <section id={`outil-${fiche.id}`} aria-labelledby={`titre-${fiche.id}`} className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h3 id={`titre-${fiche.id}`} className="text-xl font-bold">
          {fiche.titre}
        </h3>
        {pour ? <p className="text-sm text-muted">Proposé pour : {pour}</p> : null}
      </div>
      <p className="text-base leading-relaxed text-ink-2">{fiche.sert}</p>

      <dl className="flex flex-col gap-4 text-base leading-relaxed text-ink-2">
        <div className="flex flex-col gap-1.5">
          <dt className="text-sm font-bold text-ink">Insérer</dt>
          <dd className="flex flex-col gap-1.5">
            {fiche.commandes.length ? (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                {fiche.commandes.map(([id, titre], i) => (
                  <span key={id} className="inline-flex items-center gap-1.5">
                    {i > 0 ? <span className="text-muted">ou</span> : null}
                    <Kbd>/</Kbd>
                    <span className="font-medium text-ink">{titre}</span>
                  </span>
                ))}
                <span className="text-muted">(menu « / » ou « Insérer… »)</span>
              </p>
            ) : null}
            {fiche.inserer ? <p>{fiche.inserer}</p> : null}
          </dd>
        </div>
        <div className="flex flex-col gap-1.5">
          <dt className="text-sm font-bold text-ink">Dans le dialogue</dt>
          <dd>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {fiche.champs.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div className="flex flex-col gap-1.5">
          <dt className="text-sm font-bold text-ink">Pièges à éviter</dt>
          <dd>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {fiche.pieges.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>

      {fiche.exemples.map((ex) => (
        <Exemple key={ex.titre} exemple={ex} />
      ))}
    </section>
  );
}

function Exemple({ exemple }: { exemple: FicheOutil["exemples"][number] }) {
  const doc = nettoyerDocument(exemple.doc);
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-card border-2 border-line">
      <figcaption className="flex flex-wrap items-center gap-2 border-b-2 border-line bg-soft px-4 py-2.5">
        <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-ink-2">Démonstration</span>
        <span className="text-sm font-bold">{exemple.titre}</span>
      </figcaption>
      <div className="px-4 py-4 sm:px-5">
        <RenduDocument doc={doc} medias={MEDIAS_DEMO} />
      </div>
      {exemple.saisie?.length ? (
        <div className="flex flex-col gap-1.5 border-t-2 border-line px-4 py-3">
          <p className="text-sm font-bold">Saisie</p>
          <ul className="flex flex-col gap-1">
            {exemple.saisie.map((s) => (
              <li key={s}>
                <code className="rounded-[6px] bg-soft px-1.5 py-0.5 text-sm break-words text-ink-2">{s}</code>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <details className="border-t-2 border-line">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-muted">
          Document enregistré (JSON)
        </summary>
        <pre className="max-h-96 overflow-auto bg-soft px-4 py-3 text-xs leading-relaxed text-ink-2">
          {JSON.stringify(doc, null, 2)}
        </pre>
      </details>
    </figure>
  );
}
