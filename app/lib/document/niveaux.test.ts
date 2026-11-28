import { describe, expect, it } from "vitest";

import { nettoyerDocument } from "./nettoyer";
import {
  NIVEAUX_DEFAUT,
  espacer,
  longueurOnde,
  morceaux,
  niveauxHydrogene,
  normaliserNiveaux,
  photon,
  retirerNiveau,
  scientifique,
  texteFleche,
} from "./niveaux";

describe("atome d'hydrogène", () => {
  it("En = −13,6 / n², arrondi au centième", () => {
    expect(niveauxHydrogene().map((n) => n.energie)).toEqual([-13.6, -3.4, -1.51, -0.85, -0.54, -0.38, 0]);
  });

  it("raie Hα (n = 3 → n = 2) avec les constantes du sujet", () => {
    const p = photon(NIVEAUX_DEFAUT, { de: 2, vers: 1, texte: "" });
    expect(p.emission).toBe(true);
    expect(p.ev).toBeCloseTo(1.89);
    expect(p.joules).toBeCloseTo(3.024e-19, 22);
    // λ = 6,62·10⁻³⁴ × 3·10⁸ / 3,024·10⁻¹⁹ ≈ 657 nm, dans le visible.
    expect(p.lambda! * 1e9).toBeCloseTo(656.7, 1);
    expect(p.domaine).toBe("visible");
    expect(texteFleche(NIVEAUX_DEFAUT, { de: 2, vers: 1, texte: "" })).toBe("657 nm");
  });

  it("absorption vers le haut ; série de Lyman dans l'ultraviolet", () => {
    const p = photon(NIVEAUX_DEFAUT, { de: 0, vers: 1, texte: "" });
    expect(p.emission).toBe(false);
    expect(p.domaine).toBe("UV");
    expect(longueurOnde(p.lambda!)).toBe("122 nm");
  });

  it("le texte saisi remplace la longueur d'onde", () => {
    expect(texteFleche(NIVEAUX_DEFAUT, { de: 2, vers: 1, texte: "λ_1" })).toBe("λ_1");
    expect(texteFleche({ ...NIVEAUX_DEFAUT, longueurs: false }, { de: 2, vers: 1, texte: "" })).toBe("");
  });
});

describe("écriture", () => {
  it("notation scientifique", () => {
    expect(scientifique(3.024e-19)).toBe("3,02·10⁻¹⁹");
    expect(scientifique(4.567e14)).toBe("4,57·10¹⁴");
    expect(scientifique(9.996e-7)).toBe("1·10⁻⁶");
    expect(scientifique(2.5)).toBe("2,5");
  });

  it("indices et exposants dans les noms", () => {
    expect(morceaux("E_1")).toEqual([
      { t: "E", pos: "normal" },
      { t: "1", pos: "indice" },
    ]);
    expect(morceaux("E_{12} (eV)")).toEqual([
      { t: "E", pos: "normal" },
      { t: "12", pos: "indice" },
      { t: " (eV)", pos: "normal" },
    ]);
    expect(morceaux("n = 1")).toEqual([{ t: "n = 1", pos: "normal" }]);
  });
});

describe("placement des étiquettes", () => {
  it("garde les positions assez éloignées", () => {
    expect(espacer([10, 100, 200], 15)).toEqual([10, 100, 200]);
  });

  it("écarte les étiquettes trop proches autour de leur centre", () => {
    const r = espacer([100, 104, 108, 300], 15);
    expect(r[1]! - r[0]!).toBeCloseTo(15);
    expect(r[2]! - r[1]!).toBeCloseTo(15);
    expect((r[0]! + r[1]! + r[2]!) / 3).toBeCloseTo(104);
    expect(r[3]).toBe(300);
  });

  it("fusionne en chaîne et respecte l'ordre d'origine", () => {
    const r = espacer([50, 40, 45, 60], 10);
    const tries = [...r].sort((a, b) => a - b);
    for (let k = 1; k < tries.length; k++) expect(tries[k]! - tries[k - 1]!).toBeGreaterThanOrEqual(10 - 1e-9);
    expect(r[1]).toBeLessThan(r[2]!);
    expect(r[2]).toBeLessThan(r[0]!);
  });
});

describe("normalisation", () => {
  it("ignore les niveaux sans énergie et les transitions invalides", () => {
    const o = normaliserNiveaux({
      niveaux: [{ nom: "E_1", energie: "-10,4" }, { nom: "x", energie: "?" }, { nom: "E_2", energie: -5.5 }],
      transitions: [{ de: 1, vers: 0 }, { de: 0, vers: 0 }, { de: 5, vers: 0 }, { de: 0.5, vers: 1 }],
      echelle: "bizarre",
      h: -1,
    });
    expect(o.niveaux).toEqual([
      { nom: "E_1", energie: -10.4 },
      { nom: "E_2", energie: -5.5 },
    ]);
    expect(o.transitions).toEqual([{ de: 1, vers: 0, texte: "" }]);
    expect(o.echelle).toBe("proportionnelle");
    expect(o.h).toBe(6.62e-34);
  });

  it("retirer un niveau renumérote les transitions", () => {
    const o = { ...NIVEAUX_DEFAUT, transitions: [{ de: 2, vers: 1, texte: "" }, { de: 3, vers: 0, texte: "" }] };
    const r = retirerNiveau(o, 1);
    expect(r.niveaux).toHaveLength(6);
    expect(r.transitions).toEqual([{ de: 2, vers: 0, texte: "" }]);
  });

  it("le nettoyage du document garde le bloc", () => {
    const doc = nettoyerDocument({ type: "doc", content: [{ type: "niveaux", attrs: { ...NIVEAUX_DEFAUT, onclick: "x" } }] });
    const bloc = doc.content![0]!;
    expect(bloc.type).toBe("niveaux");
    expect((bloc.attrs!.niveaux as unknown[]).length).toBe(7);
    expect(bloc.attrs).not.toHaveProperty("onclick");
  });
});
