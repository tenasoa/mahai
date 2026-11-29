import { data, Form, useNavigation } from "react-router";

import type { Route } from "./+types/admin.contributeurs";
import { dateCourte } from "~/components/correction/Correction";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import { FormError, FormSucces } from "~/components/ui/Field";
import { getDb } from "~/db/db.server";
import { requireAdmin } from "~/lib/auth/session.server";
import { estRoleContribution } from "~/lib/catalogue/contribution";
import {
  changerRoleContribution,
  compteParEmail,
  contributeurs,
  demandesEnAttente,
  supprimerDemande,
} from "~/lib/catalogue/contribution.server";

/**
 * Qui écrit des sujets : demandes envoyées depuis le profil, comptes contributeur ou
 * établissement, et ajout direct par adresse e-mail. Réservé au rôle admin.
 */

export function meta({}: Route.MetaArgs) {
  return [{ title: "Contributeurs — Admin Mah.ai" }, { name: "robots", content: "noindex" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const db = getDb();
  const [demandes, comptes] = await Promise.all([demandesEnAttente(db), contributeurs(db)]);
  return { demandes, comptes };
}

const NOMS_ROLES: Record<string, string> = {
  eleve: "Élève",
  contributeur: "Contributeur",
  etablissement: "Établissement",
  moderateur: "Modérateur",
  admin: "Admin",
};

type Reponse = { message?: string; erreur?: string };

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const db = getDb();
  const f = await request.formData();
  const intention = f.get("intention");
  const userId = String(f.get("userId") ?? "");

  if (intention === "refuser") {
    await supprimerDemande(db, userId);
    return { message: "Demande refusée." } as Reponse;
  }
  if (intention === "role") {
    const role = f.get("role");
    let id = userId;
    const email = String(f.get("email") ?? "").trim();
    if (!id && email) {
      const compte = await compteParEmail(db, email);
      if (!compte) return data<Reponse>({ erreur: "Aucun compte avec cette adresse." }, { status: 404 });
      id = compte.id;
    }
    if (!id || !estRoleContribution(role)) return data<Reponse>({ erreur: "Demande incomplète." }, { status: 400 });
    const fait = await changerRoleContribution(db, id, role);
    if (!fait) return data<Reponse>({ erreur: "Ce compte est modérateur ou admin : son rôle ne change pas d'ici." }, { status: 409 });
    return { message: `Rôle changé : ${NOMS_ROLES[role]}.` } as Reponse;
  }
  return data<Reponse>({ erreur: "Action inconnue." }, { status: 400 });
}

const champ = "h-11 min-w-0 rounded-full border-2 border-control bg-soft px-4 text-base outline-none focus:border-ink";
const petit = "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium";

export default function AdminContributeurs({ loaderData, actionData }: Route.ComponentProps) {
  const { demandes, comptes } = loaderData;
  const envoi = useNavigation().state === "submitting";
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-[2rem] leading-none font-extrabold tracking-tight">Contributeurs</h1>
        <p className="text-sm text-muted lg:max-w-3xl">
          Un contributeur écrit des sujets dans « Mes sujets » et les soumet à la relecture ; un compte établissement aussi,
          avec la source « Établissement ». Les rôles modérateur et admin ne se donnent pas d'ici.
        </p>
      </div>
      <div aria-live="polite">
        {envoi ? null : (
          <>
            <FormSucces message={actionData?.message} />
            <FormError message={actionData?.erreur} />
          </>
        )}
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="titre-demandes" className="flex flex-col gap-3 lg:rounded-card lg:border-2 lg:border-line lg:p-5">
          <h2 id="titre-demandes" className="text-lg font-bold">
            Demandes {demandes.length ? <span className="text-muted tabular-nums">{demandes.length}</span> : null}
          </h2>
          {demandes.length === 0 ? (
            <EmptyState title="Aucune demande">
              <p>Un élève peut demander à proposer des sujets depuis son profil.</p>
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-3">
              {demandes.map((d) => (
                <li key={d.userId} className="flex flex-col gap-2 rounded-card bg-soft p-4">
                  <p className="font-bold">
                    {d.nom} <span className="font-normal text-muted">· {d.email}</span>
                  </p>
                  <p className="leading-relaxed whitespace-pre-line">{d.message}</p>
                  <p className="text-xs text-muted">Demande du {dateCourte(new Date(d.creeLe))}</p>
                  <Form method="post" className="flex flex-wrap gap-2">
                    <input type="hidden" name="userId" value={d.userId} />
                    <input type="hidden" name="role" value="contributeur" />
                    <Button type="submit" name="intention" value="role" disabled={envoi} className="min-h-11 text-sm">
                      Accepter
                    </Button>
                    <button type="submit" name="intention" value="refuser" disabled={envoi} className={`${petit} text-ink-2 underline underline-offset-4`}>
                      Refuser
                    </button>
                  </Form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="titre-comptes" className="flex flex-col gap-3 lg:rounded-card lg:border-2 lg:border-line lg:p-5">
          <h2 id="titre-comptes" className="text-lg font-bold">
            Comptes qui écrivent
          </h2>
          {comptes.length === 0 ? (
            <p className="text-sm text-muted">Aucun contributeur pour l'instant.</p>
          ) : (
            <ul className="divide-y-2 divide-line">
              {comptes.map((c) => (
                <li key={c.id}>
                  <Form method="post" className="flex flex-wrap items-center gap-2 py-2">
                    <input type="hidden" name="userId" value={c.id} />
                    <span className="flex min-w-0 grow basis-48 flex-col">
                      <span className="font-bold">{c.nom}</span>
                      <span className="truncate text-sm text-muted">
                        {c.email} · {c.sujets} sujet{c.sujets > 1 ? "s" : ""}
                      </span>
                    </span>
                    <select name="role" defaultValue={c.role ?? "contributeur"} aria-label={`Rôle de ${c.nom}`} className={`${champ} w-40`}>
                      <option value="contributeur">Contributeur</option>
                      <option value="etablissement">Établissement</option>
                      <option value="eleve">Élève (retirer)</option>
                    </select>
                    <button type="submit" name="intention" value="role" disabled={envoi} className={`${petit} bg-soft hover:bg-line`}>
                      Enregistrer
                    </button>
                  </Form>
                </li>
              ))}
            </ul>
          )}

          <Form method="post" className="flex flex-wrap items-center gap-2 rounded-card bg-soft p-3">
            <input
              type="email"
              name="email"
              required
              placeholder="Adresse e-mail du compte"
              aria-label="Adresse e-mail du compte"
              className={`${champ} grow basis-56 bg-surface`}
            />
            <select name="role" defaultValue="contributeur" aria-label="Rôle à donner" className={`${champ} w-40 bg-surface`}>
              <option value="contributeur">Contributeur</option>
              <option value="etablissement">Établissement</option>
            </select>
            <button type="submit" name="intention" value="role" disabled={envoi} className={`${petit} border-2 border-ink font-bold`}>
              Ajouter
            </button>
          </Form>
        </section>
      </div>
    </>
  );
}
