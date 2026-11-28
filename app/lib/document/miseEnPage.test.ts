import { describe, expect, it } from "vitest";

import { attrsMiseEnPage, estDisposee, normaliserMiseEnPage, resumeMiseEnPage } from "./miseEnPage";
import { nettoyerDocument } from "./nettoyer";

describe("disposition des figures", () => {
  it("borne la largeur et refuse les positions inconnues", () => {
    expect(normaliserMiseEnPage({ taille: 5, position: "partout" })).toEqual({ taille: 20, position: "centre" });
    expect(normaliserMiseEnPage({ taille: "47.4", position: "texte-droite" })).toEqual({ taille: 47, position: "texte-droite" });
    expect(normaliserMiseEnPage({ taille: null })).toEqual({ taille: null, position: "centre" });
  });

  it("ne garde que ce qui change quelque chose", () => {
    expect(attrsMiseEnPage({})).toEqual({});
    expect(attrsMiseEnPage({ position: "centre", taille: null })).toEqual({});
    expect(attrsMiseEnPage({ position: "droite" })).toEqual({ position: "droite" });
    expect(estDisposee({ taille: null, position: "centre" })).toBe(false);
  });

  it("résumé du bouton de l'éditeur", () => {
    expect(resumeMiseEnPage({ taille: null, position: "centre" })).toBe("Centrée");
    expect(resumeMiseEnPage({ taille: 60, position: "centre" })).toBe("Centrée · 60 %");
    expect(resumeMiseEnPage({ taille: null, position: "texte-droite" })).toBe("Texte autour à droite · 50 %");
  });

  it("le nettoyage garde la disposition des figures, pas des autres blocs", () => {
    const doc = nettoyerDocument({
      type: "doc",
      content: [
        { type: "image", attrs: { cle: "m/123e4567-e89b-42d3-a456-426614174000.webp", alt: "", taille: 40, position: "texte-gauche" } },
        { type: "diagramme", attrs: { source: "graph TD; A-->B", position: "droite" } },
        { type: "paragraph", attrs: { taille: 40 }, content: [{ type: "text", text: "Texte" }] },
      ],
    });
    expect(doc.content![0]!.attrs).toMatchObject({ taille: 40, position: "texte-gauche" });
    expect(doc.content![1]!.attrs).toEqual({ source: "graph TD; A-->B", position: "droite" });
    expect(doc.content![2]!.attrs?.taille).toBeUndefined();
  });
});
