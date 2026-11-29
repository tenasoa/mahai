import { Link } from "react-router";

import type { Route } from "./+types/admin.moderation";
import { dateCourte } from "~/components/correction/Correction";
import { EmptyState } from "~/components/ui/EmptyState";
import { getDb } from "~/db/db.server";
import { requireEditeur } from "~/lib/auth/session.server";
import { fileModeration } from "~/lib/catalogue/contribution.server";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Relecture — Admin Mah.ai" }, { name: "robots", content: "noindex" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  await requireEditeur(request);
  return { sujets: await fileModeration(getDb()) };
}

/** Sujets soumis par les contributeurs, du plus ancien au plus récent. */
export default function AdminModeration({ loaderData }: Route.ComponentProps) {
  const { sujets } = loaderData;
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-[2rem] leading-none font-extrabold tracking-tight">Relecture</h1>
        <p className="text-sm text-muted lg:max-w-3xl">
          Sujets soumis par les contributeurs. Ouvre-en un pour le relire : tu le publies, ou tu le renvoies à son auteur avec
          une note.
        </p>
      </div>
      {sujets.length === 0 ? (
        <EmptyState title="Rien à relire">
          <p>Les sujets soumis par les contributeurs apparaîtront ici.</p>
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y-2 divide-line rounded-card border-2 border-line">
          {sujets.map((s) => (
            <li key={s.id}>
              <Link to={`/admin/sujets/${s.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-soft">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-bold">{s.titre}</span>
                  <span className="text-sm text-muted">
                    {s.examen}
                    {s.annee ? ` ${s.annee}` : ""} · {s.matiere}
                  </span>
                </span>
                <span className="text-sm text-ink-2">
                  {s.auteur ?? "Compte supprimé"}
                  {s.soumisLe ? ` · ${dateCourte(new Date(s.soumisLe))}` : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
