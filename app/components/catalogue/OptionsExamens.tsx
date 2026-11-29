import type { CategorieExamen } from "~/db/schema";
import { choixExamen } from "~/lib/catalogue/examens";

/** Options d'un menu d'examens : examens nationaux, puis les rubriques (établissements, sujets libres). */
export function OptionsExamens({ examens }: { examens: { id: string; nom: string; categorie?: CategorieExamen }[] }) {
  return (
    <>
      {choixExamen(examens, { examens: {}, libres: 0 }).map((c) => (
        <option key={c.id} value={c.id}>
          {c.nom}
        </option>
      ))}
    </>
  );
}
