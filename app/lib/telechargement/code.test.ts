import { describe, expect, it } from "vitest";

import {
  afficherCode,
  ALPHABET_CODE,
  chaineCss,
  dateHeure,
  genererCode,
  LONGUEUR_CODE,
  normaliserCode,
  prenom,
} from "./code";

describe("genererCode", () => {
  it("donne 8 signes de l'alphabet, sans 0, O, 1 ni I", () => {
    for (let i = 0; i < 500; i++) {
      const code = genererCode();
      expect(code).toHaveLength(LONGUEUR_CODE);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    }
    expect(ALPHABET_CODE).toHaveLength(32);
    expect(ALPHABET_CODE).not.toMatch(/[01OI]/);
  });

  it("ne se répète pas", () => {
    const codes = new Set(Array.from({ length: 2000 }, genererCode));
    expect(codes.size).toBe(2000);
  });

  it("est toujours accepté par normaliserCode", () => {
    for (let i = 0; i < 200; i++) {
      const code = genererCode();
      expect(normaliserCode(code)).toBe(code);
      expect(normaliserCode(afficherCode(code))).toBe(code);
    }
  });
});

describe("normaliserCode", () => {
  it("accepte minuscules, tirets et espaces", () => {
    expect(normaliserCode("abcd-efgh")).toBe("ABCDEFGH");
    expect(normaliserCode(" ABCD EFGH ")).toBe("ABCDEFGH");
    expect(normaliserCode("k7m2-p9xz")).toBe("K7M2P9XZ");
  });

  it("refuse une mauvaise longueur ou un signe ambigu", () => {
    expect(normaliserCode("")).toBeNull();
    expect(normaliserCode("ABCDEFG")).toBeNull();
    expect(normaliserCode("ABCDEFGHJ")).toBeNull();
    expect(normaliserCode("ABCDEFG0")).toBeNull();
    expect(normaliserCode("ABCDEFGO")).toBeNull();
    expect(normaliserCode("ABCDEFG1")).toBeNull();
    expect(normaliserCode("ABCDEFGI")).toBeNull();
    expect(normaliserCode("ABCD_EFG")).toBeNull();
    expect(normaliserCode("ABCDÉFGH")).toBeNull();
  });
});

describe("afficherCode", () => {
  it("coupe en deux groupes", () => {
    expect(afficherCode("ABCDEFGH")).toBe("ABCD-EFGH");
  });
});

describe("prenom", () => {
  it("garde le premier mot du nom", () => {
    expect(prenom("  Hery Rakoto ")).toBe("Hery");
    expect(prenom("Nomenjanahary")).toBe("Nomenjanahary");
    expect(prenom("x".repeat(50))).toHaveLength(30);
  });
});

describe("dateHeure", () => {
  it("écrit l'heure de Madagascar (UTC+3)", () => {
    expect(dateHeure(new Date("2026-11-28T11:05:00Z"))).toBe("28/11/2026 à 14:05");
    expect(dateHeure(new Date("2026-12-31T22:30:00Z"))).toBe("01/01/2027 à 01:30");
  });
});

describe("chaineCss", () => {
  it("laisse le texte simple tel quel", () => {
    expect(chaineCss("Code ABCD-EFGH, 28/11/2026 14:05")).toBe('"Code ABCD-EFGH, 28\\00002f 11\\00002f 2026 14:05"');
  });

  it("garde l'espace qui suit un signe échappé", () => {
    // « é sur » : l'espace qui termine l'échappement est consommé, celui du texte reste.
    expect(chaineCss("é sur")).toBe('"\\0000e9  sur"');
  });

  it("échappe tout ce qui pourrait sortir de la chaîne ou de la balise", () => {
    const sortie = chaineCss('a"b\\c</style><script>é');
    expect(sortie.slice(1, -1)).not.toMatch(/["<>]/);
    expect(sortie).toContain("\\000022");
    expect(sortie).toContain("\\00003c");
    expect(sortie).toContain("\\0000e9");
  });
});
