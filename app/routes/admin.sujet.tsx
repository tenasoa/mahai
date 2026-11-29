import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";

import type { Route } from "./+types/admin.sujet";
import { Choix, Texte } from "~/components/admin/Champs";
import { EditeurRiche } from "~/components/editeur/EditeurRiche";
import { outilsActifs } from "~/lib/document/outils";
import { RenduDocument } from "~/components/document/RenduDocument";
import { Button, ButtonLink } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { FormError, FormSucces } from "~/components/ui/Field";
import { getDb } from "~/db/db.server";
import { requireAuteur, requireEditeur } from "~/lib/auth/session.server";
import { dateCourte } from "~/components/correction/Correction";
import {
  ETATS,
  LONGUEUR_NOTE,
  etatSujet,
  modifiableParAuteur,
  sourceAuteur,
  texteBorne,
  type EtatSujet,
} from "~/lib/catalogue/contribution";
import {
  nomAuteur,
  renvoyer,
  retirerSoumission,
  soumettre,
  sujetDeAuteur,
} from "~/lib/catalogue/contribution.server";
import {
  changerStatut,
  chargerListes,
  creerSujet,
  modifierSujet,
  sujetPourEdition,
  supprimerSujet,
} from "~/lib/catalogue/catalogue.server";
import { lireFormulaireSujet, type Erreurs } from "~/lib/catalogue/formulaire";
import { totalPoints, type Noeud } from "~/lib/document/nettoyer";
import { planDocument, pts } from "~/lib/document/plan";
import { ecrireLocal, lireLocal } from "~/lib/clavier";

// Toute la largeur de l'écran : la place va à l'éditeur.
export const handle = { large: true, pleine: true };

/**
 * Création et modification d'un sujet. La même route sert à l'admin (/admin/sujets/nouveau,
 * /admin/sujets/:id) et à l'espace contributeur (/contribuer/nouveau, /contribuer/:id) : le
 * contributeur n'ouvre que ses sujets, ne publie pas mais soumet à la relecture.
 */

type Mode = "admin" | "contributeur";
const modeDe = (request: Request): Mode => (new URL(request.url).pathname.startsWith("/contribuer") ? "contributeur" : "admin");

export function meta({ loaderData: data }: Route.MetaArgs) {
  const espace = data?.mode === "contributeur" ? "Mes sujets" : "Admin";
  return [{ title: `${data?.sujet ? data.sujet.titre : "Nouveau sujet"} — ${espace} Mah.ai` }, { name: "robots", content: "noindex" }];
}

const NOTICES = {
  cree: "Sujet créé (brouillon).",
  publie: "Sujet créé et publié.",
  soumis: "Sujet enregistré et soumis à la relecture.",
} as const;

export async function loader({ request, params }: Route.LoaderArgs) {
  const mode = modeDe(request);
  const session = mode === "contributeur" ? await requireAuteur(request) : await requireEditeur(request);
  const db = getDb();
  const listes = await chargerListes(db);
  if (!params.id) return { listes, sujet: null, notice: undefined, mode, auteur: null };
  const sujet =
    mode === "contributeur" ? await sujetDeAuteur(db, params.id, session.user.id) : await sujetPourEdition(db, params.id);
  if (!sujet) throw new Response("Sujet introuvable", { status: 404 });
  const url = new URL(request.url);
  const cle = (Object.keys(NOTICES) as (keyof typeof NOTICES)[]).find((k) => url.searchParams.has(k));
  const auteur = mode === "admin" && sujet.moderation ? ((await nomAuteur(db, sujet.auteurId))?.nom ?? null) : null;
  return { listes, sujet, notice: cle ? NOTICES[cle] : undefined, mode, auteur };
}

type Reponse = { erreurs: Erreurs; message?: string; erreur?: string };

/** Contributeur : enregistrer, soumettre, reprendre un sujet soumis, supprimer un brouillon. */
async function actionContributeur({ request, params }: Route.ActionArgs) {
  const session = await requireAuteur(request);
  const db = getDb();
  const f = await request.formData();
  const intention = f.get("intention");
  const existant = params.id ? await sujetDeAuteur(db, params.id, session.user.id) : null;
  if (params.id && !existant) throw new Response("Sujet introuvable", { status: 404 });
  const etat: EtatSujet = existant ? etatSujet(existant) : "brouillon";

  if (existant && intention === "supprimer") {
    if (etat === "publie") return data<Reponse>({ erreurs: {}, erreur: "Un sujet publié ne se supprime pas d'ici." }, { status: 409 });
    await supprimerSujet(db, existant.id);
    return redirect("/contribuer");
  }
  if (existant && intention === "reprendre") {
    await retirerSoumission(db, existant.id);
    return { erreurs: {}, message: "Sujet repris : modifie-le puis soumets-le de nouveau." } as Reponse;
  }
  if (!modifiableParAuteur(etat)) {
    return data<Reponse>({ erreurs: {}, erreur: "Ce sujet n'est plus modifiable." }, { status: 409 });
  }

  const listes = await chargerListes(db);
  const lu = lireFormulaireSujet(f, listes, new Date().getUTCFullYear());
  if (!lu.ok) return data<Reponse>({ erreurs: lu.erreurs }, { status: 400 });
  const donnees = { ...lu.donnees, source: sourceAuteur(session.user.role) };
  const soumis = intention === "soumettre";
  if (existant) {
    await modifierSujet(db, existant.id, donnees, listes);
    if (soumis) await soumettre(db, existant.id);
    return { erreurs: {}, message: soumis ? NOTICES.soumis : "Modifications enregistrées." } as Reponse;
  }
  const { id } = await creerSujet(db, donnees, listes, session.user.id);
  if (soumis) await soumettre(db, id);
  return redirect(`/contribuer/${id}?${soumis ? "soumis" : "cree"}`);
}

export async function action(args: Route.ActionArgs) {
  if (modeDe(args.request) === "contributeur") return actionContributeur(args);
  const { request, params } = args;
  const session = await requireEditeur(request);
  const db = getDb();
  const f = await request.formData();
  const intention = f.get("intention");

  if (params.id && intention === "renvoyer") {
    const note = texteBorne(f.get("note"), LONGUEUR_NOTE);
    if (!note) {
      return data<Reponse>(
        { erreurs: {}, erreur: `Explique à l'auteur ce qu'il doit changer (${LONGUEUR_NOTE.min} caractères au moins).` },
        { status: 400 },
      );
    }
    await renvoyer(db, params.id, note);
    return { erreurs: {}, message: "Sujet renvoyé à son auteur avec ta note." } as Reponse;
  }

  if (params.id && intention === "supprimer") {
    await supprimerSujet(db, params.id);
    return redirect("/admin/sujets");
  }
  if (params.id && intention === "depublier") {
    await changerStatut(db, params.id, false);
    return { erreurs: {}, message: "Le sujet n'est plus visible dans le catalogue." } as Reponse;
  }

  const listes = await chargerListes(db);
  const lu = lireFormulaireSujet(f, listes, new Date().getUTCFullYear());
  if (!lu.ok) return data<Reponse>({ erreurs: lu.erreurs }, { status: 400 });

  const publier = intention === "publier";
  if (params.id) {
    await modifierSujet(db, params.id, lu.donnees, listes);
    if (publier) await changerStatut(db, params.id, true);
    return {
      erreurs: {},
      message: publier ? "Sujet enregistré et publié." : "Modifications enregistrées.",
    } as Reponse;
  }
  const { id } = await creerSujet(db, lu.donnees, listes, session.user.id);
  if (publier) await changerStatut(db, id, true);
  return redirect(`/admin/sujets/${id}?${publier ? "publie" : "cree"}`);
}

export default function AdminSujet({ loaderData, actionData }: Route.ComponentProps) {
  const { listes, sujet, mode, auteur } = loaderData;
  const contrib = mode === "contributeur";
  const etat: EtatSujet = sujet ? etatSujet(sujet) : "brouillon";
  const retour = contrib ? { to: "/contribuer", nom: "Mes sujets" } : { to: "/admin/sujets", nom: "Tous les sujets" };
  const erreurs: Erreurs = actionData?.erreurs ?? {};
  const navigation = useNavigation();
  const envoi = navigation.state === "submitting";

  const [examenId, setExamenId] = useState(sujet?.examenId ?? "");
  const [matiereId, setMatiereId] = useState(sujet?.matiereId ?? "");
  const outils = outilsActifs(listes.matieres.find((m) => m.id === matiereId)?.outils);
  const [cochees, setCochees] = useState<string[]>(sujet?.series.map((s) => s.serieId) ?? []);
  const seriesExamen = listes.series.filter((s) => s.examenId === examenId);
  const seriesChoisies = useMemo(
    () => seriesExamen.filter((s) => cochees.includes(s.id)).map((s) => ({ id: s.id, nom: s.nom })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [examenId, cochees.join(",")],
  );

  const message = actionData ? actionData.message : loaderData.notice;

  const heures = sujet?.dureeMinutes ? Math.floor(sujet.dureeMinutes / 60) : undefined;
  const minutes = sujet?.dureeMinutes ? sujet.dureeMinutes % 60 : undefined;
  const nbErreurs = Object.keys(erreurs).length;

  // Ordinateur : plan et aperçu suivent les éditeurs ; un onglet à la fois.
  const [onglet, setOnglet] = useState<"enonce" | "corrige">("enonce");
  const [docEnonce, setDocEnonce] = useState<Noeud | null>(sujet?.enonce ?? null);
  const [docCorrige, setDocCorrige] = useState<Noeud | null>(sujet?.corrige ?? null);
  const enonceDiffere = useDeferredValue(docEnonce);

  // En-tête repliable pour laisser la place à l'éditeur : ouvert pour un nouveau sujet ou s'il a
  // une erreur, sinon selon le dernier choix sur cet appareil (replié par défaut).
  const erreurEntete = Object.keys(erreurs).some((c) => c !== "enonce" && c !== "corrige");
  const [enteteOuverte, setEnteteOuverte] = useState(!sujet || erreurEntete);
  useEffect(() => {
    if (sujet && !erreurEntete) setEnteteOuverte(lireLocal("admin-entete") === "ouverte");
    else if (erreurEntete) setEnteteOuverte(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- au chargement et après un envoi
  }, [erreurEntete]);
  const basculerEntete = (ouverte: boolean) => {
    setEnteteOuverte(ouverte);
    if (sujet) ecrireLocal("admin-entete", ouverte ? "ouverte" : null);
  };
  const resumeEntete = [
    listes.examens.find((e) => e.id === examenId)?.nom,
    listes.matieres.find((m) => m.id === matiereId)?.nom,
    seriesChoisies.length ? `Série${seriesChoisies.length > 1 ? "s" : ""} ${seriesChoisies.map((x) => x.nom).join(", ")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Aperçu élève (grand écran) : masquable pour élargir l'éditeur ; choix gardé sur cet appareil.
  const [apercu, setApercu] = useState(true);
  useEffect(() => setApercu(lireLocal("admin-apercu") !== "masque"), []);
  const basculerApercu = (visible: boolean) => {
    setApercu(visible);
    ecrireLocal("admin-apercu", visible ? null : "masque");
  };
  const corrigeDiffere = useDeferredValue(docCorrige);

  // Ctrl S (Cmd S) : enregistrer sans quitter le clavier.
  const enregistrer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const bouton = enregistrer.current;
        if (bouton && !bouton.disabled) bouton.form?.requestSubmit(bouton);
      }
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  const statut = sujet ? ETATS[etat].nom : "Nouveau, pas encore enregistré";

  // Contributeur : un sujet en relecture ou publié se lit, il ne se modifie plus.
  if (contrib && sujet && !modifiableParAuteur(etat)) {
    return <SujetVerrouille sujet={sujet} etat={etat} message={message} erreur={actionData?.erreur} envoi={envoi} />;
  }

  return (
    <>
      <div className="flex flex-col gap-1 lg:hidden">
        <Link to={retour.to} className="text-sm text-muted underline underline-offset-4">
          {retour.nom}
        </Link>
        <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight">
          {sujet ? sujet.titre : "Nouveau sujet"}
        </h1>
        {sujet ? (
          <p className="text-sm text-muted">
            {sujet.statut === "publie" ? (
              <>
                Publié :{" "}
                <Link to={`/sujets/${sujet.slug}`} className="underline underline-offset-4">
                  voir dans le catalogue
                </Link>
              </>
            ) : contrib ? (
              `${ETATS[etat].nom} : ${ETATS[etat].aide}`
            ) : (
              "Brouillon : invisible dans le catalogue."
            )}
          </p>
        ) : null}
      </div>

      <FormSucces message={message} />
      <FormError message={actionData?.erreur} />
      <Relecture contrib={contrib} etat={etat} sujet={sujet} auteur={auteur} envoi={envoi} />
      <FormError
        message={nbErreurs ? `Le sujet n'est pas enregistré : ${nbErreurs} champ${nbErreurs > 1 ? "s" : ""} à corriger.` : undefined}
      />

      <Form
        method="post"
        className="flex flex-col gap-6"
        // Champ obligatoire vide dans l'en-tête replié : on l'ouvre pour que le navigateur le montre.
        onInvalidCapture={(e) => {
          const replie = (e.target as HTMLElement).closest("details");
          if (replie && !replie.open) replie.open = true;
        }}
      >
        {/* Ordinateur : barre collée en haut avec le titre, l'état et les actions. */}
        <div className="sticky top-0 z-10 -mx-2 hidden items-center gap-4 border-b border-line bg-surface px-2 py-3 lg:flex">
          <Link to={retour.to} aria-label={retour.nom} className="flex size-10 items-center justify-center rounded-full hover:bg-soft">
            <Icon name="retour" size={20} />
          </Link>
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-xl font-extrabold tracking-tight">{sujet ? sujet.titre : "Nouveau sujet"}</h1>
            <p className="text-[13px] text-muted">
              {statut}
              {sujet?.statut === "publie" ? (
                <>
                  {" · "}
                  <Link to={`/sujets/${sujet.slug}`} className="underline underline-offset-4">
                    voir dans le catalogue
                  </Link>
                </>
              ) : null}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {contrib ? (
              <Button type="submit" variant="secondary" name="intention" value="soumettre" disabled={envoi} className="min-h-11 text-sm">
                Soumettre à la relecture
              </Button>
            ) : sujet?.statut === "publie" ? (
              <Button type="submit" variant="secondary" name="intention" value="depublier" formNoValidate disabled={envoi} className="min-h-11 text-sm">
                Retirer du catalogue
              </Button>
            ) : (
              <Button type="submit" variant="secondary" name="intention" value="publier" disabled={envoi} className="min-h-11 text-sm">
                Enregistrer et publier
              </Button>
            )}
            <Button ref={enregistrer} type="submit" name="intention" value="enregistrer" disabled={envoi} className="min-h-11 text-sm">
              {envoi ? "Enregistrement…" : "Enregistrer"}
              <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-medium">Ctrl S</span>
            </Button>
          </div>
        </div>

        <div
          className={`flex flex-col gap-6 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:items-start lg:gap-6 ${
            apercu ? "xl:grid-cols-[11rem_minmax(0,1fr)_minmax(0,22rem)] 2xl:grid-cols-[13rem_minmax(0,1fr)_minmax(0,26rem)]" : ""
          }`}
        >
        <PlanEditeur doc={enonceDiffere} series={seriesChoisies} />

        <div className="flex min-w-0 flex-col gap-6">
        <details
          open={enteteOuverte}
          onToggle={(e) => {
            if (e.currentTarget.open !== enteteOuverte) basculerEntete(e.currentTarget.open);
          }}
          className="group rounded-card border-2 border-line"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-card px-4 hover:bg-soft [&::-webkit-details-marker]:hidden">
            <span className="text-lg font-bold">En-tête du sujet</span>
            <span className="min-w-0 flex-1 truncate text-sm text-muted group-open:hidden">{resumeEntete || "à remplir"}</span>
            <span className="hidden flex-1 group-open:block" />
            <span className="text-sm font-medium text-ink-2 max-sm:sr-only">
              <span className="group-open:hidden">Afficher</span>
              <span className="hidden group-open:inline">Masquer</span>
            </span>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none">
              <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
        <fieldset className="flex flex-col gap-4 border-t-2 border-line p-4">
          <legend className="sr-only">En-tête du sujet</legend>
          <Texte
            id="titre"
            label="Titre"
            required
            maxLength={200}
            defaultValue={sujet?.titre}
            placeholder="Ex. Mathématiques"
            erreur={erreurs.titre}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Choix
              id="examenId"
              label="Examen"
              required
              vide="Choisir…"
              value={examenId}
              onChange={(e) => setExamenId(e.target.value)}
              options={listes.examens.map((e) => ({ valeur: e.id, libelle: e.nom }))}
              erreur={erreurs.examenId}
            />
            <Choix
              id="matiereId"
              label="Matière (épreuve)"
              required
              vide="Choisir…"
              value={matiereId}
              onChange={(e) => setMatiereId(e.target.value)}
              options={listes.matieres.map((m) => ({ valeur: m.id, libelle: m.nom }))}
              erreur={erreurs.matiereId}
            />
          </div>

          {seriesExamen.length > 0 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium">
                Séries concernées, avec leur coefficient
              </legend>
              {/* En ligne tant que la place le permet ; le coefficient vient dans la pastille de la série cochée. */}
              <ul className="flex flex-wrap gap-2">
                {seriesExamen.map((s) => {
                  const coche = cochees.includes(s.id);
                  const coef = sujet?.series.find((x) => x.serieId === s.id)?.coefficient;
                  return (
                    <li key={s.id} className="flex flex-col gap-1">
                      <div className={`flex min-h-12 items-center gap-1 rounded-full border-2 pl-4 ${coche ? "border-ink pr-1.5" : "border-line pr-4"}`}>
                      <label className="flex min-h-11 items-center gap-2.5">
                        <input
                          type="checkbox"
                          name="series"
                          value={s.id}
                          checked={coche}
                          onChange={(e) =>
                            setCochees((c) =>
                              e.target.checked ? [...c, s.id] : c.filter((x) => x !== s.id),
                            )
                          }
                          className="size-5 accent-ink"
                        />
                        Série {s.nom}
                      </label>
                      {coche ? (
                        <label className="ml-2 flex items-center gap-1.5 border-l-2 border-line pl-2.5 text-sm text-muted">
                          Coef.
                          <input
                            name={`coefficient-${s.id}`}
                            type="number"
                            min={1}
                            max={20}
                            inputMode="numeric"
                            defaultValue={coef ?? undefined}
                            aria-label={`Coefficient en série ${s.nom}`}
                            className="h-9 w-14 rounded-full border-2 border-control bg-soft px-2 text-center text-base text-ink"
                          />
                        </label>
                      ) : null}
                      </div>
                      {erreurs[`coefficient-${s.id}`] ? (
                        <span className="px-4 text-sm">{erreurs[`coefficient-${s.id}`]}</span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {seriesChoisies.length > 1 ? (
                <p className="text-sm text-muted">
                  Plusieurs séries : chaque exercice et question aura une case de points par série.
                </p>
              ) : null}
            </fieldset>
          ) : null}

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Texte
              id="annee"
              label="Année"
              type="number"
              inputMode="numeric"
              min={1960}
              max={2100}
              defaultValue={sujet?.annee ?? undefined}
              erreur={erreurs.annee}
            />
            <Texte
              id="session"
              label="Session"
              maxLength={80}
              placeholder="Normale, blanc…"
              defaultValue={sujet?.session ?? undefined}
            />
            <Texte
              id="dureeHeures"
              label="Durée : heures"
              type="number"
              inputMode="numeric"
              min={0}
              max={12}
              defaultValue={heures}
              erreur={erreurs.duree}
            />
            <Texte
              id="dureeMinutes"
              label="minutes"
              type="number"
              inputMode="numeric"
              min={0}
              max={59}
              defaultValue={minutes}
            />
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Texte
              id="codeMatiere"
              label="Code matière"
              maxLength={20}
              placeholder="Ex. 009"
              defaultValue={sujet?.codeMatiere ?? undefined}
            />
            <Texte
              id="option"
              label="Option"
              maxLength={40}
              defaultValue={sujet?.option ?? undefined}
            />
            {seriesChoisies.length === 0 ? (
              <Texte
                id="coefficient"
                label="Coefficient"
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                defaultValue={sujet?.coefficient ?? undefined}
                erreur={erreurs.coefficient}
              />
            ) : null}
            {contrib ? null : (
            <Choix
              id="source"
              label="Source"
              defaultValue={sujet?.source ?? "officiel"}
              options={[
                { valeur: "officiel", libelle: "Sujet officiel" },
                { valeur: "etablissement", libelle: "Établissement" },
                { valeur: "contributeur", libelle: "Contributeur" },
              ]}
            />
            )}
          </div>
          <Texte
            id="niveau"
            label="Niveau (facultatif)"
            maxLength={80}
            placeholder="Ex. Terminale, L1"
            defaultValue={sujet?.niveau ?? undefined}
          />
        </fieldset>
        </details>

        <div className="hidden items-center gap-3 lg:flex">
        <div role="tablist" aria-label="Partie du sujet" className="flex gap-1 rounded-full bg-soft p-1">
          {(
            [
              ["enonce", "Énoncé"],
              ["corrige", "Corrigé"],
            ] as const
          ).map(([id, nom]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={onglet === id}
              onClick={() => setOnglet(id)}
              className={`min-h-10 rounded-full px-5 text-sm font-bold ${onglet === id ? "bg-surface text-ink" : "text-muted hover:text-ink"}`}
            >
              {nom}
              {erreurs[id] ? " (à corriger)" : ""}
            </button>
          ))}
        </div>
        {apercu ? null : (
          <button
            type="button"
            onClick={() => basculerApercu(true)}
            className="ml-auto hidden min-h-10 rounded-full px-4 text-sm font-medium text-ink-2 hover:bg-soft xl:block"
          >
            Afficher l'aperçu élève
          </button>
        )}
        </div>

        <section className={`flex flex-col gap-2 ${onglet === "enonce" ? "" : "lg:hidden"}`}>
          <h2 className="text-lg font-bold lg:sr-only">Énoncé</h2>
          {erreurs.enonce ? <FormError message={erreurs.enonce} /> : null}
          <EditeurRiche
            name="enonce"
            libelle="Énoncé"
            initial={sujet?.enonce ?? null}
            placeholder="Écris l'énoncé, ou ajoute un exercice avec « + Exercice »."
            series={seriesChoisies}
            outils={outils}
            surDocument={setDocEnonce}
          />
        </section>

        <section className={`flex flex-col gap-2 ${onglet === "corrige" ? "" : "lg:hidden"}`}>
          <h2 className="text-lg font-bold lg:sr-only">Corrigé (facultatif)</h2>
          {erreurs.corrige ? <FormError message={erreurs.corrige} /> : null}
          <EditeurRiche
            name="corrige"
            libelle="Corrigé"
            initial={sujet?.corrige ?? null}
            placeholder="Corrigé détaillé, avec les mêmes exercices."
            series={seriesChoisies}
            outils={outils}
            surDocument={setDocCorrige}
          />
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-3 lg:hidden">
          <Button type="submit" name="intention" value="enregistrer" disabled={envoi}>
            {envoi ? "Enregistrement…" : "Enregistrer"}
          </Button>
          {contrib ? (
            <Button type="submit" variant="secondary" name="intention" value="soumettre" disabled={envoi}>
              Soumettre à la relecture
            </Button>
          ) : sujet?.statut === "publie" ? (
            <Button
              type="submit"
              variant="secondary"
              name="intention"
              value="depublier"
              formNoValidate
              disabled={envoi}
            >
              Retirer du catalogue
            </Button>
          ) : (
            <Button type="submit" variant="secondary" name="intention" value="publier" disabled={envoi}>
              Enregistrer et publier
            </Button>
          )}
          </div>
          {sujet ? (
            <button
              type="submit"
              name="intention"
              value="supprimer"
              formNoValidate
              disabled={envoi}
              onClick={(e) => {
                if (!window.confirm("Supprimer définitivement ce sujet ? Cette action est irréversible.")) {
                  e.preventDefault();
                }
              }}
              className="ml-auto min-h-12 px-2 text-sm font-medium text-ink-2 underline underline-offset-4"
            >
              Supprimer le sujet
            </button>
          ) : null}
        </div>
        </div>

        {apercu ? (
        <ApercuEleve
          onMasquer={() => basculerApercu(false)}
          doc={onglet === "enonce" ? enonceDiffere : corrigeDiffere}
          partie={onglet === "enonce" ? "Énoncé" : "Corrigé"}
          series={seriesChoisies}
        />
        ) : null}
        </div>
      </Form>
    </>
  );
}

/** Plan de l'énoncé (ordinateur) : exercices et barème, avec le total par série. */
function PlanEditeur({ doc, series }: { doc: Noeud | null; series: { id: string; nom: string }[] }) {
  const plan = useMemo(() => planDocument(doc, series[0]?.id), [doc, series]);
  const totaux = useMemo(
    () =>
      series.length > 1
        ? series.map((s) => ({ nom: `Série ${s.nom}`, total: doc ? totalPoints(doc, s.id) : null }))
        : [{ nom: "Total", total: doc ? totalPoints(doc, series[0]?.id) : null }],
    [doc, series],
  );
  return (
    <nav aria-label="Plan de l'énoncé" className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] flex-col gap-3 overflow-y-auto lg:flex">
      <p className="text-xs font-medium text-muted">Plan de l'énoncé</p>
      {plan.length ? (
        <ol className="flex flex-col gap-1 text-sm">
          {plan.map((e) => (
            <li key={e.id} className={`flex items-baseline gap-2 rounded-xl px-2.5 py-1.5 ${e.genre === "partie" ? "font-bold" : "text-ink-2"}`}>
              <span className="min-w-0 flex-1">{e.titre}</span>
              {e.points !== null ? (
                <span className="shrink-0 text-xs text-muted tabular-nums">{pts(e.points)}</span>
              ) : e.genre !== "partie" ? (
                <span className="shrink-0 text-xs text-muted">sans barème</span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">Les exercices et les questions apparaîtront ici.</p>
      )}
      {totaux.some((t) => t.total !== null) ? (
        <ul className="flex flex-col gap-1.5 border-t border-line pt-3 text-sm">
          {totaux.map((t) => {
            const juste = t.total === 20;
            return (
              <li key={t.nom} className="flex items-center gap-2">
                <span className="flex-1 font-bold">{t.nom}</span>
                <span className="tabular-nums">{t.total !== null ? `${String(t.total).replace(".", ",")} / 20` : "—"}</span>
                <Icon name={juste ? "juste" : "erreur"} size={16} />
                <span className="sr-only">{juste ? "barème complet" : "le total n'est pas 20"}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </nav>
  );
}

/** Ce que verra l'élève, mis à jour pendant la saisie (grand écran). */
function ApercuEleve({
  doc,
  partie,
  series,
  onMasquer,
}: {
  onMasquer: () => void;
  doc: Noeud | null;
  partie: string;
  series: { id: string; nom: string }[];
}) {
  const [vue, setVue] = useState<"telephone" | "ordinateur">("telephone");
  return (
    <section aria-label="Aperçu élève" className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] flex-col gap-3 xl:flex">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-xs font-medium text-muted" title="Ce que verra l'élève">Aperçu · {partie}</p>
        <div className="flex gap-1 rounded-full bg-soft p-1" role="group" aria-label="Taille de l'aperçu">
          {(
            [
              ["telephone", "Téléphone"],
              ["ordinateur", "Ordinateur"],
            ] as const
          ).map(([id, nom]) => (
            <button
              key={id}
              type="button"
              aria-pressed={vue === id}
              onClick={() => setVue(id)}
              className={`min-h-8 rounded-full px-3 text-xs font-bold ${vue === id ? "bg-surface text-ink" : "text-muted hover:text-ink"}`}
            >
              {nom}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onMasquer}
          title="Masquer l'aperçu pour élargir l'éditeur"
          className="min-h-8 rounded-full px-3 text-xs font-bold text-ink-2 hover:bg-soft"
        >
          Masquer
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-card border-2 border-line bg-soft p-3">
        <div className={`mx-auto rounded-[14px] bg-surface p-4 ${vue === "telephone" ? "max-w-[375px]" : ""}`}>
          {doc ? (
            <RenduDocument doc={doc} serie={series.length === 1 ? series[0]!.id : null} series={series} />
          ) : (
            <p className="py-8 text-center text-sm text-muted">Rien à afficher pour l'instant.</p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Bandeau de relecture : la note du modérateur pour l'auteur, ou la décision pour le modérateur. */
function Relecture({
  contrib,
  etat,
  sujet,
  auteur,
  envoi,
}: {
  contrib: boolean;
  etat: EtatSujet;
  sujet: { soumisLe: Date | null; noteModeration: string | null } | null;
  auteur: string | null;
  envoi: boolean;
}) {
  if (contrib) {
    if (etat === "renvoye") {
      return (
        <section aria-label="Note du modérateur" className="flex flex-col gap-2 rounded-card bg-a-revoir p-4">
          <p className="font-bold">À reprendre avant publication</p>
          <p className="leading-relaxed whitespace-pre-line">{sujet?.noteModeration}</p>
          <p className="text-sm text-ink-2">Corrige le sujet, puis soumets-le de nouveau.</p>
        </section>
      );
    }
    return <p className="text-sm text-muted">{ETATS.brouillon.aide} Un modérateur le relit avant toute publication.</p>;
  }
  if (etat === "renvoye") {
    return (
      <section aria-label="Relecture" className="flex flex-col gap-1 rounded-card border-2 border-line p-4 text-sm">
        <p className="font-bold">Renvoyé à {auteur ?? "son auteur"}</p>
        <p className="whitespace-pre-line text-ink-2">{sujet?.noteModeration}</p>
      </section>
    );
  }
  if (etat !== "soumis") return null;
  return (
    <section aria-labelledby="titre-relecture" className="flex flex-col gap-3 rounded-card bg-a-revoir p-4">
      <h2 id="titre-relecture" className="font-bold">
        Soumis par {auteur ?? "un contributeur"}
        {sujet?.soumisLe ? ` le ${dateCourte(new Date(sujet.soumisLe))}` : ""}
      </h2>
      <p className="text-sm">
        Relis-le, corrige au besoin, puis publie-le. S'il faut que l'auteur le reprenne, renvoie-le avec une note.
      </p>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-bold underline underline-offset-4">
          Renvoyer à l'auteur
        </summary>
        <Form method="post" className="mt-2 flex flex-col gap-2">
          <label htmlFor="note" className="text-sm font-medium">
            Ce que l'auteur doit changer
          </label>
          <textarea
            id="note"
            name="note"
            required
            minLength={LONGUEUR_NOTE.min}
            maxLength={LONGUEUR_NOTE.max}
            rows={4}
            className="rounded-[14px] border-2 border-control bg-surface p-3 text-base outline-none focus:border-ink"
          />
          <Button type="submit" variant="secondary" name="intention" value="renvoyer" disabled={envoi} className="self-start">
            Renvoyer avec cette note
          </Button>
        </Form>
      </details>
    </section>
  );
}

/** Contributeur : sujet en relecture ou publié, en lecture seule. */
function SujetVerrouille({
  sujet,
  etat,
  message,
  erreur,
  envoi,
}: {
  sujet: { titre: string; slug: string; enonce: Noeud; corrige: Noeud | null };
  etat: EtatSujet;
  message?: string;
  erreur?: string;
  envoi: boolean;
}) {
  return (
    <div className="flex flex-col gap-5 lg:max-w-3xl">
      <div className="flex flex-col gap-1">
        <Link
          to="/contribuer"
          className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-medium text-ink-2 no-underline hover:text-ink"
        >
          <Icon name="retour" size={16} />
          Mes sujets
        </Link>
        <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight lg:text-4xl">{sujet.titre}</h1>
      </div>
      <FormSucces message={message} />
      <FormError message={erreur} />
      <section className="flex flex-col items-start gap-3 rounded-card border-2 border-line p-5">
        <p className="font-bold">{ETATS[etat].nom}</p>
        <p className="text-sm text-ink-2">{ETATS[etat].aide}</p>
        {etat === "soumis" ? (
          <Form method="post">
            <Button type="submit" name="intention" value="reprendre" disabled={envoi}>
              Reprendre pour modifier
            </Button>
          </Form>
        ) : (
          <ButtonLink to={`/sujets/${sujet.slug}`}>Voir dans le catalogue</ButtonLink>
        )}
      </section>
      <section aria-labelledby="titre-enonce" className="flex flex-col gap-3">
        <h2 id="titre-enonce" className="text-lg font-bold">
          Énoncé
        </h2>
        <RenduDocument doc={sujet.enonce} />
      </section>
      {sujet.corrige ? (
        <details className="rounded-card border-2 border-line p-4">
          <summary className="cursor-pointer font-bold">Corrigé</summary>
          <div className="mt-3">
            <RenduDocument doc={sujet.corrige} />
          </div>
        </details>
      ) : null}
    </div>
  );
}
