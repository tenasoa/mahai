import { describe, expect, it } from "vitest";

import { nettoyerDocument } from "./nettoyer";
import { NUAGE_DEFAUT, calculer, equationDroite, fenetre, lireSerie, normaliserNuage, pasRond, tailleGroupe1, type Nuage } from "./nuage";

const avec = (p: Partial<Nuage>): Nuage => ({ ...NUAGE_DEFAUT, ...p });

describe("calculs du nuage", () => {
  it("point moyen, variances, covariance et corrélation", () => {
    const c = calculer(NUAGE_DEFAUT)!;
    expect(c.n).toBe(6);
    expect(c.G).toEqual({ x: 3.5, y: 20 });
    expect(c.vx).toBeCloseTo(17.5 / 6);
    expect(c.vy).toBeCloseTo(30);
    expect(c.cov).toBeCloseTo(56 / 6);
    expect(c.r).toBeCloseTo(0.99778, 4);
    expect(c.droite).toBeNull();
  });

  it("droite de Mayer : deux groupes dans l'ordre du tableau", () => {
    const c = calculer(avec({ ajustement: "mayer" }))!;
    expect(c.mayer!.k).toBe(3);
    expect(c.mayer!.G1.x).toBeCloseTo(2);
    expect(c.mayer!.G1.y).toBeCloseTo(46 / 3);
    expect(c.mayer!.G2.y).toBeCloseTo(74 / 3);
    expect(c.droite!.a).toBeCloseTo(28 / 9);
    expect(c.droite!.b).toBeCloseTo(82 / 9);
    // La droite passe par G1, G2 et donc par G.
    expect(c.droite!.a * c.G.x + c.droite!.b).toBeCloseTo(c.G.y);
  });

  it("Mayer avec un nombre impair de points et une coupure imposée", () => {
    expect(tailleGroupe1(7, 0)).toBe(3);
    expect(tailleGroupe1(7, 4)).toBe(4);
    expect(tailleGroupe1(7, 9)).toBe(3);
    const c = calculer(avec({ ajustement: "mayer", coupure: 2 }))!;
    expect(c.mayer!.k).toBe(2);
    expect(c.mayer!.G1).toEqual({ x: 1.5, y: 13.5 });
  });

  it("moindres carrés : a = cov / V(x), la droite passe par G", () => {
    const c = calculer(avec({ ajustement: "moindres-carres" }))!;
    expect(c.droite!.a).toBeCloseTo(3.2);
    expect(c.droite!.b).toBeCloseTo(8.8);
  });

  it("cas dégénérés : aucun point, abscisses toutes égales", () => {
    expect(calculer(avec({ points: [] }))).toBeNull();
    const c = calculer(avec({ points: [{ x: 2, y: 1 }, { x: 2, y: 5 }], ajustement: "moindres-carres" }))!;
    expect(c.droite).toBeNull();
    expect(c.r).toBeNull();
  });
});

describe("écriture", () => {
  it("équation de la droite à la française", () => {
    expect(equationDroite({ a: 3.2, b: 8.8 })).toBe("y = 3,2x + 8,8");
    expect(equationDroite({ a: -2, b: 0 })).toBe("y = −2x");
    expect(equationDroite({ a: 1, b: -4.5 })).toBe("y = x − 4,5");
    expect(equationDroite({ a: 0, b: 5 })).toBe("y = 5");
    expect(equationDroite({ a: 28 / 9, b: 82 / 9 }, 2)).toBe("y = 3,11x + 9,11");
  });

  it("lit une série tapée comme dans un tableau d'énoncé", () => {
    expect(lireSerie("1990 ; 1992  1994").valeurs).toEqual([1990, 1992, 1994]);
    expect(lireSerie("1,5 2.5 −3").valeurs).toEqual([1.5, 2.5, -3]);
    expect(lireSerie("1 deux").erreur).toContain("deux");
  });
});

describe("fenêtre", () => {
  it("pas ronds", () => {
    expect(pasRond(6)).toBe(1);
    expect(pasRond(30)).toBe(5);
    expect(pasRond(14)).toBe(2.5);
  });

  it("encadre les points sans les coller aux axes, sans descendre sous zéro", () => {
    const f = fenetre(NUAGE_DEFAUT, calculer(NUAGE_DEFAUT));
    expect(f.xmin).toBe(0);
    expect(f.xmax).toBeGreaterThan(6);
    expect(f.ymin).toBeLessThan(12);
    expect(f.ymin).toBeGreaterThanOrEqual(0);
    expect(f.ymax).toBeGreaterThan(28);
  });

  it("respecte l'origine imposée et inclut la lecture d'estimation", () => {
    const o = avec({
      points: [{ x: 2000, y: 52 }, { x: 2002, y: 55 }, { x: 2004, y: 61 }],
      origineX: 2000,
      origineY: 50,
      ajustement: "moindres-carres",
      lecture: 2010,
    });
    const f = fenetre(o, calculer(o));
    expect(f.xmin).toBe(2000);
    expect(f.ymin).toBe(50);
    expect(f.xmax).toBeGreaterThanOrEqual(2010);
  });
});

describe("normalisation", () => {
  it("garde les points valides, borne les valeurs et ignore le reste", () => {
    const o = normaliserNuage({
      points: [{ x: "1,5", y: 2 }, { x: "a", y: 1 }, null, { x: 3, y: 4 }],
      ajustement: "n'importe",
      coupure: 9,
      nomX: "x".repeat(100),
    });
    expect(o.points).toEqual([{ x: 1.5, y: 2 }, { x: 3, y: 4 }]);
    expect(o.ajustement).toBe("aucun");
    expect(o.coupure).toBe(0);
    expect(o.nomX).toHaveLength(40);
    expect(o.pointMoyen).toBe(true);
    expect(o.equation).toBe(false);
    expect(o.lecture).toBeNull();
  });

  it("le nettoyage du document garde le bloc", () => {
    const doc = nettoyerDocument({
      type: "doc",
      content: [{ type: "nuage", attrs: { ...NUAGE_DEFAUT, ajustement: "mayer", script: "<x>" } }],
    });
    const bloc = doc.content![0]!;
    expect(bloc.type).toBe("nuage");
    expect(bloc.attrs!.ajustement).toBe("mayer");
    expect(bloc.attrs).not.toHaveProperty("script");
  });
});
