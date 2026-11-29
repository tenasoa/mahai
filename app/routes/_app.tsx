import { useEffect } from "react";
import { Link, Outlet, useMatches, useNavigate, type ShouldRevalidateFunctionArgs } from "react-router";

import type { Route } from "./+types/_app";
import { BarreHaute } from "~/components/layout/BarreHaute";
import { champRecherche } from "~/components/catalogue/recherche";
import { BottomNav } from "~/components/layout/BottomNav";
import { Logo } from "~/components/ui/Logo";
import { getDb } from "~/db/db.server";
import { getSession } from "~/lib/auth/session.server";
import { chargerListes } from "~/lib/catalogue/catalogue.server";
import { estAuteur } from "~/lib/catalogue/contribution";
import { champSaisi } from "~/lib/clavier";

/**
 * Mise en page d'une route de l'application (`export const handle`) :
 * - `large` : la page occupe toute la largeur sur ordinateur (sinon une colonne de lecture) ;
 * - `pleine` : avec `large`, la page va jusqu'aux bords de l'écran (éditeur de sujet).
 */
export type MiseEnPage = { large?: boolean; pleine?: boolean };

export async function loader({ request }: Route.LoaderArgs) {
  const [session, listes] = await Promise.all([getSession(request), chargerListes(getDb())]);
  const role = session?.user.role ?? "";
  return {
    utilisateur: session ? { nom: session.user.name, editeur: role === "admin" || role === "moderateur", auteur: estAuteur(role) } : null,
    matieres: listes.matieres.map(({ id, nom, couleur, icone }) => ({ id, nom, couleur, icone })),
  };
}

/** Les matières et la session ne changent qu'après un envoi de formulaire. */
export function shouldRevalidate({ formMethod, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) {
  return formMethod ? defaultShouldRevalidate : false;
}

/** Coquille : barre du haut sur ordinateur, en-tête et navigation du bas sur téléphone. */
export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const matches = useMatches();
  const page = (matches[matches.length - 1]?.handle ?? {}) as MiseEnPage;
  const navigate = useNavigate();

  // « / » : chercher un sujet, depuis n'importe quelle page.
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || champSaisi(document.activeElement)) return;
      e.preventDefault();
      const champ = champRecherche();
      if (champ) champ.focus();
      else navigate("/sujets", { state: { chercher: true } });
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [navigate]);

  return (
    <div className="min-h-dvh">
      <BarreHaute utilisateur={loaderData.utilisateur} matieres={loaderData.matieres} />
      <div className="min-w-0">
        <header className="pas-imprime mx-auto flex max-w-xl items-center justify-between px-5 pt-5 pb-2 lg:hidden">
          <Link to="/" aria-label="Mah.ai, accueil">
            <Logo />
          </Link>
        </header>
        <main
          className={`mx-auto flex max-w-xl flex-col gap-5 px-5 pt-2 pb-32 lg:px-10 lg:pt-8 lg:pb-16 ${
            page.pleine ? "lg:max-w-[120rem] lg:px-8" : page.large ? "lg:max-w-[88rem]" : "lg:max-w-3xl"
          }`}
        >
          <Outlet />
        </main>
      </div>
      <BottomNav connecte={Boolean(loaderData.utilisateur)} />
    </div>
  );
}
