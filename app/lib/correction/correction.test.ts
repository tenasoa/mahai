import { describe, expect, it } from "vitest";

import type { Noeud } from "../document/nettoyer";
import { baremeSujet, cleRepere, lireJson, messageEchec, normaliserResultat, texteNumerote, texteReponse } from "./correction";

const p = (t: string): Noeud => ({ type: "paragraph", content: [{ type: "text", text: t }] });
const q = (t: string, points?: number, pointsSeries?: Record<string, number>): Noeud => ({
  type: "question",
  attrs: { points: points ?? null, ...(pointsSeries ? { pointsSeries } : {}) },
  content: [p(t)],
});

const enonce: Noeud = {
  type: "doc",
  content: [
    p("Calculatrice autorisée."),
    { type: "exercice", attrs: { titre: "Suites", points: 4 }, content: [p("Soit u."), q("Calculer u1.", 2), q("Montrer que…", 3)] },
    { type: "exercice", attrs: { titre: "Géométrie", points: 6, pointsSeries: { "bac-c": 8 } }, content: [p("Rédiger.")] },
    q("Question finale.", 2),
  ],
};

describe("barème", () => {
  it("numérote comme le plan et garde l'exercice parent", () => {
    expect(baremeSujet(enonce)).toEqual([
      { repere: "1.1", sur: 2, exercice: { repere: "1", sur: 4 } },
      { repere: "1.2", sur: 3, exercice: { repere: "1", sur: 4 } },
      { repere: "Ex. 2", sur: 6, exercice: null },
      { repere: "1", sur: 2, exercice: null },
    ]);
    expect(baremeSujet(enonce, "bac-c")[2]!.sur).toBe(8);
  });

  it("texte numéroté avec ou sans points", () => {
    const t = texteNumerote(enonce);
    expect(t).toContain("## Exercice 1 — Suites (4 pts)");
    expect(t).toContain("[1.1] (2 pts) Calculer u1.");
    expect(t).toContain("[1] (2 pts) Question finale.");
    expect(texteNumerote(enonce, null, false)).toContain("[1.2] Montrer que…");
  });
});

describe("réponse du modèle", () => {
  it("lit le texte et le JSON même entouré", () => {
    expect(texteReponse({ choices: [{ message: { content: "abc" } }] })).toBe("abc");
    expect(texteReponse({ response: { a: 1 } })).toBe('{"a":1}');
    expect(lireJson('```json\n{"a": 2}\n```')).toEqual({ a: 2 });
    expect(lireJson("rien")).toBeNull();
  });

  it("repères comparables", () => {
    expect(cleRepere("Question 1.2)")).toBe("1.2");
    expect(cleRepere("1-2")).toBe("1.2");
    expect(cleRepere("Exercice 2")).toBe("ex2");
    expect(cleRepere("Ex. 2")).toBe("ex2");
  });

  it("borne les points, complète les oublis, respecte l'exercice", () => {
    const r = normaliserResultat(
      {
        lisible: true,
        appreciation: "Bien.",
        questions: [
          { repere: "Question 1.1", points: 2, statut: "juste", commentaire: "Oui.", correction: "$u_1=3$" },
          { repere: "1.2", points: 5, statut: "partiel", commentaire: "Presque.", correction: "" },
          { repere: "Ex. 2", points: 3.1, statut: "partiel", commentaire: "", correction: "" },
          { repere: "9.9", points: 4, statut: "juste", commentaire: "", correction: "" },
        ],
      },
      baremeSujet(enonce),
      12,
    )!;
    // 1.2 bornée à 3, puis l'exercice 1 (2 + 3 > 4) ramené à 4 au prorata.
    expect(r.questions.map((x) => x.points)).toEqual([1.5, 2.5, 3, 0]);
    expect(r.questions[3]).toMatchObject({ repere: "1", statut: "absent" });
    expect(r.note).toBe(7);
    expect(r.sur).toBe(12);
  });

  it("absent vaut zéro, réponse inexploitable refusée", () => {
    const r = normaliserResultat({ questions: [{ repere: "1.1", points: 2, statut: "absent" }] }, baremeSujet(enonce), null)!;
    expect(r.questions[0]!.points).toBe(0);
    expect(r.sur).toBe(13);
    expect(normaliserResultat({ questions: "x" }, [], null)).toBeNull();
  });

  it("sans barème garde les repères du modèle", () => {
    const r = normaliserResultat({ questions: [{ repere: "a", points: 1, statut: "juste" }] }, [], null)!;
    expect(r.questions).toHaveLength(1);
    expect(r.sur).toBeNull();
  });

  it("message d'échec lisible", () => {
    expect(messageEchec(new Error("3036: daily free allocation exceeded"))).toMatch(/limite/);
    expect(messageEchec(new Error("boom"))).toMatch(/Réessaie/);
  });
});
