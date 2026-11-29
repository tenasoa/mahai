import { describe, expect, it } from "vitest";

import {
  LONGUEUR_NOTE,
  estAuteur,
  estRoleContribution,
  etatSujet,
  modifiableParAuteur,
  sourceAuteur,
  texteBorne,
} from "./contribution";

describe("etatSujet", () => {
  it("un sujet publié est publié, quelle que soit la relecture", () => {
    expect(etatSujet({ statut: "publie", moderation: null })).toBe("publie");
    expect(etatSujet({ statut: "publie", moderation: "soumis" })).toBe("publie");
  });
  it("un brouillon suit la relecture", () => {
    expect(etatSujet({ statut: "brouillon", moderation: null })).toBe("brouillon");
    expect(etatSujet({ statut: "brouillon", moderation: "soumis" })).toBe("soumis");
    expect(etatSujet({ statut: "brouillon", moderation: "renvoye" })).toBe("renvoye");
  });
});

describe("droits de l'auteur", () => {
  it("modifie ses brouillons et les sujets renvoyés seulement", () => {
    expect(modifiableParAuteur("brouillon")).toBe(true);
    expect(modifiableParAuteur("renvoye")).toBe(true);
    expect(modifiableParAuteur("soumis")).toBe(false);
    expect(modifiableParAuteur("publie")).toBe(false);
  });
  it("seuls les rôles d'auteur écrivent", () => {
    expect(estAuteur("contributeur")).toBe(true);
    expect(estAuteur("etablissement")).toBe(true);
    expect(estAuteur("admin")).toBe(true);
    expect(estAuteur("eleve")).toBe(false);
    expect(estAuteur(undefined)).toBe(false);
  });
  it("la source suit le rôle", () => {
    expect(sourceAuteur("etablissement")).toBe("etablissement");
    expect(sourceAuteur("contributeur")).toBe("contributeur");
    expect(sourceAuteur("admin")).toBe("contributeur");
  });
  it("l'admin ne donne jamais modérateur ni admin depuis la page des contributeurs", () => {
    expect(estRoleContribution("contributeur")).toBe(true);
    expect(estRoleContribution("eleve")).toBe(true);
    expect(estRoleContribution("admin")).toBe(false);
    expect(estRoleContribution("moderateur")).toBe(false);
  });
});

describe("texteBorne", () => {
  it("refuse un texte trop court, coupe un texte trop long", () => {
    expect(texteBorne("  court ", LONGUEUR_NOTE)).toBeNull();
    expect(texteBorne(null, LONGUEUR_NOTE)).toBeNull();
    expect(texteBorne("Revoir la question 2.", LONGUEUR_NOTE)).toBe("Revoir la question 2.");
    expect(texteBorne("x".repeat(3000), LONGUEUR_NOTE)).toHaveLength(LONGUEUR_NOTE.max);
  });
});
