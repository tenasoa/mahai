import { describe, expect, it } from "vitest";

import { nettoyerDocument } from "./nettoyer";
import {
  GRAPHE_DEFAUT,
  coloration,
  connexe,
  degres,
  euler,
  matrice,
  normaliserGraphe,
  plusCourtChemin,
  positions,
  retirerSommet,
  type Graphe,
} from "./graphe";

const graphe = (n: number, aretes: [number, number, number?][], oriente = false): Graphe =>
  normaliserGraphe({
    sommets: Array.from({ length: n }, (_, i) => ({ nom: String.fromCharCode(65 + i) })),
    aretes: aretes.map(([de, vers, poids]) => ({ de, vers, poids: poids ?? null })),
    oriente,
  });

describe("graphe", () => {
  it("degrés et matrice d'adjacence", () => {
    expect(degres(GRAPHE_DEFAUT).map((d) => d.degre)).toEqual([3, 2, 3, 2]);
    expect(matrice(GRAPHE_DEFAUT)).toEqual([
      [0, 1, 1, 1],
      [1, 0, 1, 0],
      [1, 1, 0, 1],
      [1, 0, 1, 0],
    ]);
    const o = graphe(2, [[0, 1], [0, 1], [1, 1]], true);
    expect(matrice(o)).toEqual([
      [0, 2],
      [0, 1],
    ]);
    expect(degres(o)[1]).toEqual({ degre: 4, entrant: 3, sortant: 1 });
  });

  it("Euler : chaîne, cycle, aucun", () => {
    expect(euler(GRAPHE_DEFAUT)).toMatchObject({ genre: "chaine", extremites: [0, 2] });
    expect(euler(graphe(3, [[0, 1], [1, 2], [2, 0]])).genre).toBe("cycle");
    expect(euler(graphe(4, [[0, 1], [2, 3]])).raison).toContain("connexe");
    expect(connexe(graphe(3, [[0, 1]]))).toBe(true);
  });

  it("plus court chemin pondéré", () => {
    const g = graphe(4, [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 6]]);
    expect(plusCourtChemin(g, 0, 3)).toEqual({ longueur: 4, sommets: [0, 2, 1, 3], aretes: [1, 2, 3] });
    expect(plusCourtChemin(graphe(3, [[0, 1]]), 0, 2)).toBeNull();
    expect(plusCourtChemin(graphe(2, [[1, 0]], true), 0, 1)).toBeNull();
    expect(plusCourtChemin(graphe(2, [[0, 1, -1]]), 0, 1)).toBe("negatif");
  });

  it("coloration de Welsh-Powell", () => {
    const c = coloration(GRAPHE_DEFAUT);
    expect(new Set(c).size).toBe(3);
    for (const x of GRAPHE_DEFAUT.aretes) expect(c[x.de]).not.toBe(c[x.vers]);
  });

  it("retirer un sommet renumérote les arêtes", () => {
    const g = retirerSommet({ ...GRAPHE_DEFAUT, chemin: { de: 1, vers: 3 } }, 0);
    expect(g.sommets.map((s) => s.nom)).toEqual(["B", "C", "D"]);
    expect(g.aretes).toEqual([
      { de: 0, vers: 1, poids: null },
      { de: 1, vers: 2, poids: null },
    ]);
    expect(g.chemin).toEqual({ de: 0, vers: 2 });
  });

  it("nettoyage : arêtes vers des sommets absents retirées", () => {
    const g = normaliserGraphe({ sommets: [{ nom: "" }, { nom: "Paris-Nord!" }], aretes: [{ de: 0, vers: 5 }, { de: 0, vers: 1, poids: "3" }], chemin: { de: 0, vers: 0 } });
    expect(g.sommets.map((s) => s.nom)).toEqual(["A", "Paris-No"]);
    expect(g.aretes).toEqual([{ de: 0, vers: 1, poids: null }]);
    expect(g.chemin).toBeNull();
    const doc = nettoyerDocument({ type: "doc", content: [{ type: "graphe", attrs: GRAPHE_DEFAUT }] });
    expect(doc.content![0]!.type).toBe("graphe");
  });

  it("positions en cercle ou libres", () => {
    const p = positions(GRAPHE_DEFAUT);
    expect(p.every((q) => q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1)).toBe(true);
    expect(positions({ ...GRAPHE_DEFAUT, disposition: "libre" })[0]).toEqual({ x: 0.1, y: expect.closeTo(0.2) });
  });
});
