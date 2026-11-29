import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";

import { Icon } from "~/components/ui/Icon";
import { Logo } from "~/components/ui/Logo";
import type { Couleur } from "~/db/schema";
import { TuileMatiere } from "~/components/ui/Pictogramme";
import { ITEMS } from "./BottomNav";
import { debutExamen, EVENEMENT_RECENTS, lireRecents, type SujetRecent } from "~/lib/recents";

export type UtilisateurCoquille = { nom: string; editeur: boolean; auteur: boolean } | null;
export type MatiereCoquille = { id: string; nom: string; couleur: Couleur; icone: string | null };

/**
 * Navigation sur ordinateur (≥ 1024 px) : remplace la barre du bas et laisse toute la largeur à la page.
 * Le logo mène à l'accueil, le compte au profil. Elle ne colle pas en haut de l'écran : les barres
 * collantes des pages (éditeur, lecture) prennent le relais.
 */
export function BarreHaute({ utilisateur, matieres }: { utilisateur: UtilisateurCoquille; matieres: MatiereCoquille[] }) {
  const lien = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-10 items-center gap-2 rounded-full px-3 text-[15px] whitespace-nowrap xl:px-3.5 ${isActive ? "bg-soft font-bold text-ink" : "text-muted hover:text-ink"}`;
  return (
    <header className="pas-imprime hidden border-b border-line lg:block">
      <div className="mx-auto grid h-16 max-w-[120rem] grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 xl:gap-6 xl:px-8">
        <Link to="/" aria-label="Mah.ai, accueil" className="justify-self-start">
          <Logo />
        </Link>
        <nav aria-label="Navigation principale" className="min-w-0">
          <ul className="flex items-center gap-1">
            {ITEMS.filter((item) => item.to !== "/" && item.to !== "/profil").map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} prefetch="intent" className={lien}>
                  <Icon name={item.icon} size={18} />
                  {item.label}
                </NavLink>
              </li>
            ))}
            {utilisateur?.auteur ? (
              <li>
                <NavLink to="/contribuer" className={lien}>
                  <Icon name="crayon" size={18} />
                  Mes sujets
                </NavLink>
              </li>
            ) : null}
            {utilisateur?.editeur ? (
              <li>
                <Link to="/admin/sujets" className={lien({ isActive: false })}>
                  <Icon name="admin" size={18} />
                  Admin
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>

        <div className="flex items-center gap-2 justify-self-end">
          <ExamenEnCours />
          <MenuRecents matieres={matieres} />
          {utilisateur ? (
            <NavLink
              to="/profil"
              className={({ isActive }) =>
                `flex min-h-10 items-center gap-2 rounded-full py-1 pr-1 pl-1 text-sm xl:pr-4 ${isActive ? "bg-soft font-bold" : "hover:bg-soft"}`
              }
            >
              <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-soft text-sm font-bold">
                {utilisateur.nom.trim().charAt(0).toUpperCase() || "?"}
              </span>
              <span className="sr-only max-w-44 truncate xl:not-sr-only">{utilisateur.nom}</span>
            </NavLink>
          ) : (
            <Link to="/connexion" className="inline-flex min-h-10 items-center rounded-full bg-soft px-5 text-sm font-bold hover:bg-line">
              Se connecter
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/** Les sujets récents dans un menu déroulant (sans JS, le <details> s'ouvre quand même). */
function MenuRecents({ matieres }: { matieres: MatiereCoquille[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const fermer = (e: Event) => {
      const d = menu.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("pointerdown", fermer);
    document.addEventListener("keydown", fermer);
    return () => {
      document.removeEventListener("pointerdown", fermer);
      document.removeEventListener("keydown", fermer);
    };
  }, []);
  return (
    <details ref={menu} className="group relative">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-full px-3 text-[15px] whitespace-nowrap xl:px-3.5 text-muted hover:text-ink group-open:bg-soft group-open:text-ink [&::-webkit-details-marker]:hidden">
        Récents
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none">
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="absolute top-full right-0 z-30 mt-2 w-80 rounded-card border-2 border-line bg-surface p-2 pt-3">
        <Recents matieres={matieres} />
      </div>
    </details>
  );
}

/** Relit les sujets récents à l'ouverture d'un sujet (cet onglet) ou dans un autre onglet. */
function useRecents() {
  const [recents, setRecents] = useState<SujetRecent[] | null>(null);
  useEffect(() => {
    const lire = () => setRecents(lireRecents());
    lire();
    window.addEventListener(EVENEMENT_RECENTS, lire);
    window.addEventListener("storage", lire);
    return () => {
      window.removeEventListener(EVENEMENT_RECENTS, lire);
      window.removeEventListener("storage", lire);
    };
  }, []);
  return recents;
}

const RECENTS_AFFICHES = 5;

/** Derniers sujets ouverts sur cet appareil. */
function Recents({ matieres }: { matieres: MatiereCoquille[] }) {
  const recents = useRecents();
  const { pathname } = useLocation();
  if (recents === null) return null; // avant la lecture du navigateur : rien plutôt qu'un faux vide
  return (
    <nav aria-labelledby="titre-recents" className="flex min-h-0 flex-col">
      <p id="titre-recents" className="mb-2 ml-3.5 text-xs font-medium text-muted">
        Récents
      </p>
      {recents.length ? (
        <ul className="flex flex-col gap-0.5">
          {recents.slice(0, RECENTS_AFFICHES).map((r) => {
            const m = matieres.find((x) => x.id === r.matiereId);
            const actif = pathname === `/sujets/${r.slug}`;
            return (
              <li key={r.slug}>
                <Link
                  to={`/sujets/${r.slug}`}
                  prefetch="intent"
                  aria-current={actif ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 ${actif ? "bg-soft" : "hover:bg-soft/60"}`}
                >
                  <TuileMatiere couleur={m?.couleur} icone={m?.icone} taille={28} />
                  <span className="flex min-w-0 flex-col">
                    <span className={`truncate text-sm ${actif ? "font-bold" : "text-ink-2"}`}>{r.titre}</span>
                    <span className="truncate text-xs text-muted">{r.examen}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mx-3.5 text-[13px] leading-normal text-muted">Les sujets que tu ouvres apparaîtront ici.</p>
      )}
    </nav>
  );
}

/** « 1:42:10 », « 12:05 ». */
function chrono(secondes: number) {
  const s = Math.max(0, Math.floor(secondes));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const deux = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${deux(m)}:${deux(s % 60)}` : `${m}:${deux(s % 60)}`;
}

/** Mode examen lancé sur un sujet : le temps restant, et un lien pour y revenir (barre du haut). */
function ExamenEnCours() {
  const recents = useRecents();
  const { pathname } = useLocation();
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const enCours = (recents ?? [])
    .map((r) => ({ r, debut: debutExamen(r.slug) }))
    .find((x): x is { r: SujetRecent; debut: number } => x.debut !== null && x.r.dureeMinutes !== null);
  const actif = Boolean(enCours);
  useEffect(() => {
    if (!actif) return;
    setMaintenant(Date.now());
    const minuterie = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(minuterie);
  }, [actif]);

  // Sur la page du sujet, le bandeau du mode examen suffit.
  if (!enCours || pathname === `/sujets/${enCours.r.slug}`) return null;
  const restant = (enCours.debut + enCours.r.dureeMinutes! * 60_000 - maintenant) / 1000;
  return (
    <Link
      to={`/sujets/${enCours.r.slug}`}
      title={`${restant > 0 ? "Mode examen en cours" : "Temps écoulé"} : ${enCours.r.titre}`}
      className="flex min-h-10 items-center gap-2 rounded-full bg-a-revoir px-4 text-sm font-bold tabular-nums hover:outline-2 hover:outline-ink"
    >
      <Icon name="chrono" size={16} />
      <span className="sr-only">{restant > 0 ? "Mode examen en cours, temps restant :" : "Temps écoulé :"}</span>
      {chrono(restant)}
    </Link>
  );
}
