import { Icon } from "~/components/ui/Icon";
import { nombreNote, type ResultatCorrection, type StatutQuestion } from "~/lib/correction/correction";
import type { StatutCorrection } from "~/db/schema";

/** Petits éléments communs à la liste des corrections et au résultat. */

export const dateCourte = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Indian/Antananarivo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

export const EN_COURS: StatutCorrection[] = ["en_attente", "lecture", "correction"];

const ETAT: Record<StatutCorrection, string> = {
  en_attente: "En attente",
  lecture: "Lecture de la copie",
  correction: "Correction",
  terminee: "Corrigée",
  echec: "Échec",
};

/** Note « 12,5 / 20 », ou l'état tant que la correction n'est pas finie. */
export function EtatCorrection({ statut, resultat }: { statut: StatutCorrection; resultat: ResultatCorrection | null }) {
  if (statut === "terminee" && resultat) {
    return (
      <span className="shrink-0 rounded-full bg-soft px-3 py-1 text-sm font-extrabold tabular-nums">
        {nombreNote(resultat.note)}
        {resultat.sur !== null ? ` / ${nombreNote(resultat.sur)}` : " pts"}
      </span>
    );
  }
  return (
    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${statut === "echec" ? "bg-erreur" : "bg-soft text-ink-2"}`}>
      {ETAT[statut]}
    </span>
  );
}

const QUESTION: Record<StatutQuestion, { libelle: string; fond: string; icone: "juste" | "erreur" | null }> = {
  juste: { libelle: "Juste", fond: "bg-juste", icone: "juste" },
  partiel: { libelle: "À revoir", fond: "bg-a-revoir", icone: null },
  faux: { libelle: "Faux", fond: "bg-erreur", icone: "erreur" },
  absent: { libelle: "Non traitée", fond: "bg-soft", icone: null },
};

/** Pastille d'état d'une question : couleur doublée d'un libellé (et d'une icône). */
export function EtatQuestion({ statut }: { statut: StatutQuestion }) {
  const e = QUESTION[statut];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${e.fond}`}>
      {e.icone ? <Icon name={e.icone} size={14} /> : <span aria-hidden="true" className="size-2 rounded-full bg-ink" />}
      {e.libelle}
    </span>
  );
}
