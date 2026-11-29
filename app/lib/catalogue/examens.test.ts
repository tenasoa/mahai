import { describe, expect, it } from "vitest";

import { choixExamen, estRubrique } from "./examens";

const examens = [
  { id: "bac", nom: "BAC", categorie: "national" as const },
  { id: "cntemad-l2", nom: "CNTEMAD L2", categorie: "etablissement" as const },
  { id: "bepc", nom: "BEPC", categorie: "national" as const },
  { id: "cntemad-m1", nom: "CNTEMAD M1", categorie: "etablissement" as const },
];

describe("choixExamen", () => {
  it("garde les examens nationaux un par un et réunit ceux des établissements", () => {
    const choix = choixExamen(examens, { examens: { bac: 2, "cntemad-l2": 3, "cntemad-m1": 5 }, libres: 1 });
    expect(choix).toEqual([
      { id: "bac", nom: "BAC", n: 2 },
      { id: "bepc", nom: "BEPC", n: 0 },
      { id: "etablissements", nom: "Examens des établissements", n: 8 },
      { id: "libres", nom: "Sujets libres", n: 1 },
    ]);
  });

  it("sans examen d'établissement, pas de rubrique « établissements »", () => {
    const choix = choixExamen([examens[0]], { examens: {}, libres: 0 });
    expect(choix.map((c) => c.id)).toEqual(["bac", "libres"]);
  });
});

describe("estRubrique", () => {
  it("ne reconnaît que les rubriques", () => {
    expect(estRubrique("libres")).toBe(true);
    expect(estRubrique("etablissements")).toBe(true);
    expect(estRubrique("bac")).toBe(false);
    expect(estRubrique("toString")).toBe(false);
    expect(estRubrique(null)).toBe(false);
  });
});
