import { describe, expect, it } from "vitest";

import { nettoyerDocument } from "./nettoyer";
import {
  ORDO_DEFAUT,
  analyser,
  codeLibre,
  disposer,
  normaliserOrdo,
  reseauPert,
  type Ordonnancement,
} from "./ordonnancement";

const projet = (taches: [string, number, string[]][]): Ordonnancement =>
  normaliserOrdo({ taches: taches.map(([code, duree, avant]) => ({ code, duree, avant })) });

describe("ordonnancement", () => {
  it("dates, marges et chemin critique", () => {
    const a = analyser(ORDO_DEFAUT);
    if (!a.ok) throw new Error("circuit");
    expect(a.duree).toBe(10);
    const d = Object.fromEntries(a.taches.map((t) => [t.code, t]));
    expect([d.A!.tot, d.B!.tot, d.C!.tot, d.D!.tot, d.E!.tot]).toEqual([0, 0, 3, 3, 7]);
    expect([d.A!.tard, d.B!.tard, d.C!.tard, d.D!.tard, d.E!.tard]).toEqual([0, 3, 3, 5, 7]);
    expect([d.B!.margeTotale, d.B!.margeLibre, d.D!.margeTotale, d.D!.margeLibre]).toEqual([3, 1, 2, 2]);
    expect(a.taches.filter((t) => t.critique).map((t) => t.code)).toEqual(["A", "C", "E"]);
    expect(a.chemins).toEqual([["A", "C", "E"]]);
    expect([d.A!.rang, d.D!.rang, d.E!.rang]).toEqual([1, 2, 3]);
  });

  it("deux chemins critiques", () => {
    const a = analyser(projet([["A", 2, []], ["B", 2, []], ["C", 1, ["A", "B"]]]));
    expect(a.ok && a.chemins).toEqual([["A", "C"], ["B", "C"]]);
  });

  it("signale un circuit", () => {
    const a = analyser(projet([["A", 1, ["C"]], ["B", 1, ["A"]], ["C", 1, ["B"]], ["D", 1, []]]));
    expect(a.ok).toBe(false);
    if (!a.ok) expect([...a.cycle].sort()).toEqual(["A", "B", "C"]);
  });

  it("nettoie les codes et les antériorités", () => {
    const o = normaliserOrdo({
      taches: [
        { code: " A ", duree: -2, avant: ["A", "Z"] },
        { code: "A", duree: 1 },
        { code: "B", duree: 2, avant: ["A", "A"] },
      ],
      representation: "x",
    });
    expect(o.taches).toEqual([
      { code: "A", libelle: "", duree: 0, avant: [] },
      { code: "B", libelle: "", duree: 2, avant: ["A"] },
    ]);
    expect(o.representation).toBe("mpm");
  });

  it("code libre pour une nouvelle tâche", () => {
    expect(codeLibre(ORDO_DEFAUT)).toBe("F");
  });
});

describe("réseau PERT", () => {
  it("une seule tâche fictive pour l'exemple classique", () => {
    const r = reseauPert(ORDO_DEFAUT)!;
    expect(r.evenements).toHaveLength(5);
    const num = new Map(r.evenements.map((e) => [e.id, e.numero]));
    const arcs = r.arcs.map((x) => `${x.tache ?? "fictive"} ${num.get(x.de)}→${num.get(x.vers)}`).sort();
    expect(arcs).toEqual(["A 1→2", "B 1→3", "C 2→4", "D 3→4", "E 4→5", "fictive 2→3"]);
    const fin = r.evenements.find((e) => e.numero === 5)!;
    expect([fin.tot, fin.tard]).toEqual([10, 10]);
    expect(r.arcs.filter((x) => x.critique).map((x) => x.tache)).toEqual(["A", "C", "E"]);
  });

  it("deux tâches entre les mêmes événements : une fictive", () => {
    const r = reseauPert(projet([["B", 2, []], ["C", 3, []], ["D", 1, ["B", "C"]]]))!;
    expect(r.arcs.filter((x) => x.tache === null)).toHaveLength(1);
    const paires = r.arcs.filter((x) => x.tache).map((x) => `${x.de}-${x.vers}`);
    expect(new Set(paires).size).toBe(paires.length);
  });

  it("pas de réseau avec un circuit", () => {
    expect(reseauPert(projet([["A", 1, ["B"]], ["B", 1, ["A"]]]))).toBeNull();
  });
});

describe("disposition", () => {
  it("range par colonnes et centre", () => {
    const { ligne, lignes } = disposer(
      [
        { id: "a", rang: 0 },
        { id: "b", rang: 1 },
        { id: "c", rang: 1 },
      ],
      (id) => (id === "a" ? [] : ["a"]),
    );
    expect(lignes).toBe(2);
    expect(ligne.get("a")).toBe(0.5);
    expect([ligne.get("b"), ligne.get("c")]).toEqual([0, 1]);
  });
});

it("le nettoyage garde le bloc", () => {
  const doc = nettoyerDocument({ type: "doc", content: [{ type: "ordonnancement", attrs: { ...ORDO_DEFAUT, style: "x" } }] });
  expect(doc.content![0]!.type).toBe("ordonnancement");
  expect(doc.content![0]!.attrs).not.toHaveProperty("style");
});
