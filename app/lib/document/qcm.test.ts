import { describe, expect, it } from "vitest";

import { nettoyerDocument } from "./nettoyer";
import {
  QCM_DEFAUT,
  bonnesReponses,
  corrigerQcm,
  decouperFormules,
  erreurQcm,
  erreurTrous,
  estMultiple,
  morceauxTrous,
  motsBanque,
  normaliserQcm,
  normaliserTrous,
  repere,
  trouJuste,
  type Qcm,
} from "./qcm";

const qcm = (justes: boolean[]): Qcm => ({
  ...QCM_DEFAUT,
  choix: justes.map((juste, i) => ({ texte: `choix ${i + 1}`, juste })),
});

describe("formules dans un texte", () => {
  it("sépare le texte et les formules", () => {
    expect(decouperFormules("Si $x = 2$ alors $y$.")).toEqual([
      { formule: false, t: "Si " },
      { formule: true, t: "x = 2" },
      { formule: false, t: " alors " },
      { formule: true, t: "y" },
      { formule: false, t: "." },
    ]);
  });

  it("un dollar seul ou échappé reste du texte", () => {
    expect(decouperFormules("Prix : 5 $")).toEqual([{ formule: false, t: "Prix : 5 $" }]);
    expect(decouperFormules("de \\$3 à \\$5")).toEqual([{ formule: false, t: "de $3 à $5" }]);
  });
});

describe("QCM", () => {
  it("repères A, a, 1", () => {
    expect(repere(2, "A")).toBe("C");
    expect(repere(2, "a")).toBe("c");
    expect(repere(2, "1")).toBe("3");
  });

  it("une seule bonne réponse : juste seulement si on coche celle-là", () => {
    const q = qcm([false, true, false]);
    expect(estMultiple(q)).toBe(false);
    expect(corrigerQcm(q, [1]).juste).toBe(true);
    expect(corrigerQcm(q, [0])).toEqual({ juste: false, etats: ["faux", "oubli", null] });
    expect(bonnesReponses(q)).toBe("B");
  });

  it("plusieurs bonnes réponses : toutes, et aucune fausse", () => {
    const q = qcm([true, false, true, false]);
    expect(estMultiple(q)).toBe(true);
    expect(corrigerQcm(q, [0, 2]).juste).toBe(true);
    expect(corrigerQcm(q, [0]).juste).toBe(false);
    expect(corrigerQcm(q, [0, 1, 2]).juste).toBe(false);
    expect(bonnesReponses(q)).toBe("A, C");
  });

  it("erreurs avant d'enregistrer", () => {
    expect(erreurQcm(QCM_DEFAUT)).toContain("deux choix");
    expect(erreurQcm(qcm([false, false]))).toContain("bonne réponse");
    expect(erreurQcm(qcm([false, true]))).toBeNull();
  });

  it("la lecture ignore les choix vides, l'éditeur les garde", () => {
    expect(normaliserQcm(QCM_DEFAUT).choix).toHaveLength(0);
    expect(normaliserQcm(QCM_DEFAUT, true).choix).toHaveLength(4);
    expect(normaliserQcm({ numerotation: "z", choix: [{ texte: "Vrai", juste: "oui" }] })).toMatchObject({
      numerotation: "A",
      choix: [{ texte: "Vrai", juste: false }],
    });
  });
});

describe("texte à trous", () => {
  it("découpe le texte et les trous, avec les variantes", () => {
    expect(morceauxTrous("Le chat [[mange]] la [[souris|sourie]].")).toEqual([
      { trou: false, t: "Le chat " },
      { trou: true, reponses: ["mange"], n: 0 },
      { trou: false, t: " la " },
      { trou: true, reponses: ["souris", "sourie"], n: 1 },
      { trou: false, t: "." },
    ]);
    expect(morceauxTrous("vide [[ ]] reste")).toEqual([{ trou: false, t: "vide [[ ]] reste" }]);
  });

  it("compare sans majuscules ni espaces en trop, mais avec les accents", () => {
    expect(trouJuste("  Mange ", ["mange"])).toBe(true);
    expect(trouJuste("aujourd’hui", ["aujourd'hui"])).toBe(true);
    expect(trouJuste("eleve", ["élève"])).toBe(false);
    expect(trouJuste("sourie", ["souris", "sourie"])).toBe(true);
  });

  it("liste des mots : réponses et intrus par ordre alphabétique", () => {
    const t = normaliserTrous({ texte: "Il [[est]] parti, nous [[sommes]] là.", banque: true, intrus: ["es", " ", "ont"] });
    expect(t.intrus).toEqual(["es", "ont"]);
    expect(motsBanque(t)).toEqual(["es", "est", "ont", "sommes"]);
    expect(motsBanque(normaliserTrous({ texte: "Il [[est]] grand [[et]] il [[est]] fort.", intrus: ["Et"] }))).toEqual(["est", "Et"]);
  });

  it("au moins un trou", () => {
    expect(erreurTrous(normaliserTrous({ texte: "Pas de trou." }))).not.toBeNull();
    expect(erreurTrous(normaliserTrous({ texte: "Un [[trou]]." }))).toBeNull();
  });

  it("le nettoyage garde les deux blocs", () => {
    const doc = nettoyerDocument({
      type: "doc",
      content: [
        { type: "qcm", attrs: { ...qcm([true, false]), onclick: "x" } },
        { type: "trous", attrs: { texte: "Un [[trou]].", banque: true } },
      ],
    });
    expect(doc.content!.map((n) => n.type)).toEqual(["qcm", "trous"]);
    expect(doc.content![0]!.attrs).not.toHaveProperty("onclick");
    expect((doc.content![0]!.attrs!.choix as unknown[]).length).toBe(2);
  });
});
