import { describe, expect, it } from "vitest";

import { COMMANDES } from "~/components/editeur/commandes";
import { nettoyerDocument, type Noeud } from "~/lib/document/nettoyer";
import { OUTILS } from "~/lib/document/outils";
import { FAMILLES, FICHES, MEDIAS_DEMO, fichesPour } from "./editeur";

const types = (n: Noeud): string[] => [n.type, ...(n.content ?? []).flatMap(types)];

describe("aide de l'éditeur", () => {
  it("a une fiche pour chaque outil du profil de matière", () => {
    const decrits = new Set(FICHES.map((f) => f.outil));
    expect(OUTILS.map((o) => o.id).filter((id) => !decrits.has(id))).toEqual([]);
  });

  it("cite chaque commande du menu « / » avec son vrai titre et son outil", () => {
    const citees = new Map(FICHES.flatMap((f) => f.commandes.map(([id, titre]) => [id, { titre, outil: f.outil }] as const)));
    expect(COMMANDES.map((c) => c.id).filter((id) => !citees.has(id))).toEqual([]);
    for (const c of COMMANDES) {
      const fiche = citees.get(c.id)!;
      expect(fiche.titre, c.id).toBe(c.titre);
      // Une commande liée à un outil est décrite dans la fiche de cet outil.
      expect(fiche.outil, c.id).toBe(c.outil ?? null);
    }
    const connues = new Set(COMMANDES.map((c) => c.id));
    expect([...citees.keys()].filter((id) => !connues.has(id))).toEqual([]);
  });

  it("a des ancres uniques et des familles connues", () => {
    const ids = FICHES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    const familles = new Set<string>(FAMILLES.map((f) => f.id));
    expect(FICHES.filter((f) => !familles.has(f.famille))).toEqual([]);
  });

  describe.each(FICHES.map((f) => [f.id, f] as const))("fiche %s", (_, fiche) => {
    it("a au moins un exemple, et chaque exemple garde ses blocs au nettoyage", () => {
      expect(fiche.exemples.length).toBeGreaterThan(0);
      for (const ex of fiche.exemples) {
        const propre = nettoyerDocument(ex.doc);
        // Aucun nœud perdu : un exemple invalide disparaîtrait en silence de la page.
        expect(types(propre), ex.titre).toEqual(types(ex.doc));
        // Nettoyer deux fois ne change rien : l'exemple est déjà dans sa forme enregistrée.
        expect(nettoyerDocument(propre)).toEqual(propre);
      }
    });

    it("montre son outil dans ses exemples", () => {
      if (!fiche.outil || fiche.commandes.length === 0) return;
      const attendus = fiche.commandes.map(([id]) => TYPE_DE_COMMANDE[id] ?? id);
      const presents = new Set(fiche.exemples.flatMap((ex) => types(ex.doc)));
      expect(attendus.filter((type) => !presents.has(type))).toEqual([]);
    });
  });

  it("sert les images de démonstration depuis public/exemples", () => {
    const cles = FICHES.flatMap((f) => f.exemples.flatMap((ex) => cles_(ex.doc)));
    expect(cles.length).toBeGreaterThan(0);
    for (const cle of cles) expect(MEDIAS_DEMO[cle], cle).toMatch(/^\/exemples\/[a-z-]+\.svg$/);
  });

  it("filtre par profil de matière en gardant les outils toujours disponibles", () => {
    expect(fichesPour(null)).toBe(FICHES);
    const maths = fichesPour(["graphique", "geometrie"]);
    expect(maths.map((f) => f.outil).filter(Boolean)).toEqual(["graphique", "geometrie"]);
    expect(maths.some((f) => f.id === "qcm")).toBe(true);
    expect(fichesPour([]).every((f) => f.outil === null)).toBe(true);
  });
});

/** Nœud attendu dans l'exemple pour chaque commande (quand il diffère de l'identifiant). */
const TYPE_DE_COMMANDE: Record<string, string> = {
  chimie: "blockMath",
  document: "documentNumerote",
  algo: "codeBlock",
  code: "codeBlock",
  signes: "variations",
  "table-verite": "table",
};

function cles_(n: Noeud): string[] {
  const ici = (n.type === "image" || n.type === "schema") && typeof n.attrs?.cle === "string" ? [n.attrs.cle] : [];
  return [...ici, ...(n.content ?? []).flatMap(cles_)];
}
