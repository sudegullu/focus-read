import { describe, expect, it } from "vitest";
import { STOPWORDS } from "./stopwords";
import { normalizeToken } from "./tokenize";

describe("STOPWORDS", () => {
  it("holds common English and Turkish function words", () => {
    expect(STOPWORDS.size).toBeGreaterThan(80);
    for (const word of ["the", "and", "of", "ve", "bir", "icin", "gibi"]) {
      expect(STOPWORDS.has(word)).toBe(true);
    }
  });

  it("keeps content words that look like function words in a folded form", () => {
    expect(STOPWORDS.has("su")).toBe(false);
  });

  it("stores every entry already normalized", () => {
    for (const word of STOPWORDS) {
      expect(normalizeToken(word)).toBe(word);
      expect(normalizeToken(word, "tr")).toBe(word);
    }
  });

  it("has no one-character entries, which tokenize drops anyway", () => {
    for (const word of STOPWORDS) {
      expect(Array.from(word).length).toBeGreaterThan(1);
    }
  });
});
