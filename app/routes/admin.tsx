import { Link, NavLink, Outlet, useMatches } from "react-router";

import type { Route } from "./+types/admin";
import { Logo } from "~/components/ui/Logo";
import { getDb } from "~/db/db.server";
import { requireEditeur } from "~/lib/auth/session.server";
import { nombreASoumettre } from "~/lib/catalogue/contribution.server";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Admin — Mah.ai" }, { name: "robots", content: "noindex" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const session = await requireEditeur(request);
  return {
    nom: session.user.name,
    admin: session.user.role === "admin",
    aRelire: await nombreASoumettre(getDb()),
  };
}

const lien = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold ${
    isActive ? "bg-soft text-ink" : "text-muted hover:text-ink"
  }`;

/** Espace de gestion du catalogue (admin et modérateurs). Plus large que l'application. */
export default function Admin({ loaderData }: Route.ComponentProps) {
  const { admin, aRelire } = loaderData;
  const matches = useMatches();
  // L'éditeur de sujet prend toute la largeur sur ordinateur (plan, éditeur, aperçu).
  const large = Boolean((matches[matches.length - 1]?.handle as { large?: boolean } | undefined)?.large);
  // Les autres pages (listes, tableaux) passent aussi en largeur d'ordinateur.
  const largeur = large ? "max-w-4xl lg:max-w-[120rem] lg:px-8" : "max-w-4xl lg:max-w-6xl lg:px-8 xl:max-w-7xl";
  return (
    <div className="min-h-dvh">
      <header className={`mx-auto flex ${largeur} flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-2`}>
        <Link to="/" aria-label="Mah.ai, accueil">
          <Logo />
        </Link>
        <nav aria-label="Admin" className="flex flex-wrap gap-1">
          <NavLink to="/admin/sujets" className={lien}>
            Sujets
          </NavLink>
          <NavLink to="/admin/moderation" className={lien}>
            Relecture
            {aRelire ? (
              <span className="ml-1.5 rounded-full bg-a-revoir px-2 text-xs text-ink tabular-nums">
                {aRelire}
                <span className="sr-only"> à relire</span>
              </span>
            ) : null}
          </NavLink>
          {admin ? (
            <NavLink to="/admin/contributeurs" className={lien}>
              Contributeurs
            </NavLink>
          ) : null}
          <NavLink to="/admin/listes" className={lien}>
            Listes
          </NavLink>
          <NavLink to="/admin/images" className={lien}>
            Images
          </NavLink>
          <NavLink to="/admin/telechargements" className={lien}>
            Téléchargements
          </NavLink>
          <NavLink to="/aide/editeur" className={lien}>
            Aide
          </NavLink>
        </nav>
      </header>
      <main className={`mx-auto flex ${largeur} flex-col gap-5 px-5 pt-2 pb-20`}>
        <Outlet />
      </main>
    </div>
  );
}
