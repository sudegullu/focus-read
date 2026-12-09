import { describe, expect, it } from "vitest";
import { RETRIEVAL_STEM_PREFIX } from "../constants";
import { normalizeToken, resolveLang, tokenize } from "./tokenize";

describe("tokenize", () => {
  it("folds Turkish text and cuts it to the stem prefix", () => {
    expect(tokenize("İstanbul'da", "tr")).toEqual(["istan"]);
  });

  it("lowercases English text", () => {
    expect(tokenize("ISTANBUL", "en")).toEqual(["istan"]);
  });

  it("removes diacritics and keeps short words whole", () => {
    expect(tokenize("naïve")).toEqual(["naive"]);
  });

  it("drops stopwords and keeps numbers", () => {
    expect(tokenize("in 2024")).toEqual(["2024"]);
  });

  it("returns nothing for empty or stopword-only input", () => {
    expect(tokenize("")).toEqual([]);
    expect(tokenize("   ")).toEqual([]);
    expect(tokenize("the and of")).toEqual([]);
    expect(tokenize("ve bir için", "tr")).toEqual([]);
  });

  it("ignores punctuation", () => {
    expect(tokenize("Hello, world! ... (cats)")).toEqual([
      "hello",
      "world",
      "cats",
    ]);
  });

  it("drops one-letter words but keeps one-digit numbers", () => {
    expect(tokenize("a b 7 x9 c")).toEqual(["7", "x9"]);
  });

  it("keeps repeated words, so term frequency can be counted", () => {
    expect(tokenize("cat cat dog")).toEqual(["cat", "cat", "dog"]);
  });

  it("folds Turkish letters so queries typed without them still match", () => {
    expect(tokenize("öğrenciler", "tr")).toEqual(tokenize("ogrenci", "tr"));
    expect(tokenize("ÇIĞ ŞEKER", "tr")).toEqual(["cig", "seker"]);
    expect(tokenize("ılık", "tr")).toEqual(["ilik"]);
  });

  it("lowercases the Turkish dotted and dotless I according to the language", () => {
    expect(tokenize("IŞIK", "tr")).toEqual(["isik"]);
    expect(tokenize("İŞÇİ", "tr")).toEqual(["isci"]);
    expect(tokenize("İŞÇİ", "en")).toEqual(["isci"]);
  });

  it("cuts to the stem prefix by code points, not UTF-16 units", () => {
    const word = "\u{10428}".repeat(RETRIEVAL_STEM_PREFIX + 2);
    const [stem, ...rest] = tokenize(word);

    expect(rest).toEqual([]);
    expect(Array.from(stem ?? "")).toEqual(
      Array.from(word).slice(0, RETRIEVAL_STEM_PREFIX),
    );
  });

  it("keeps words of exactly the stem length whole", () => {
    expect(tokenize("house")).toEqual(["house"]);
    expect(tokenize("houses")).toEqual(["house"]);
  });

  it("does not throw on an invalid language tag", () => {
    for (const lang of ["not a tag!", "", "en_US", "x"]) {
      expect(() => tokenize("İstanbul'da güzel", lang)).not.toThrow();
    }
    expect(tokenize("Hello World", "not a tag!")).toEqual(["hello", "world"]);
  });
});

describe("normalizeToken", () => {
  it("lowercases, strips diacritics and folds dotless i", () => {
    expect(normalizeToken("İSTANBUL", "tr")).toBe("istanbul");
    expect(normalizeToken("Çağrı")).toBe("cagri");
    expect(normalizeToken("ılık")).toBe("ilik");
  });

  it("does not throw on an invalid language tag", () => {
    expect(normalizeToken("Ünal", "not a tag!")).toBe("unal");
  });
});

describe("resolveLang", () => {
  it("returns canonical tags and undefined for missing or invalid ones", () => {
    expect(resolveLang("tr")).toBe("tr");
    expect(resolveLang("en-us")).toBe("en-US");
    expect(resolveLang(undefined)).toBeUndefined();
    expect(resolveLang("not a tag!")).toBeUndefined();
    expect(resolveLang("en_US")).toBeUndefined();
  });
});
