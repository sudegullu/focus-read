import { describe, expect, it } from "vitest";
import { RETRIEVAL_TOP_K } from "../constants";
import type { Passage } from "./passages";
import { splitPassages } from "./passages";
import { selectPassages } from "./selectPassages";

function passagesOf(...texts: string[]): Passage[] {
  return texts.map((text, index) => ({
    id: index + 1,
    start: 0,
    end: text.length,
    text,
  }));
}

/** One long word: a single token that matches no question, used to size a passage. */
function pad(chars: number): string {
  return "p".repeat(chars);
}

function ids(passages: Passage[]): number[] {
  return passages.map((passage) => passage.id);
}

describe("selectPassages", () => {
  it("returns no passages for no passages", () => {
    expect(selectPassages([], "anything", 100, "en")).toEqual([]);
  });

  it("returns every passage when the whole article fits", () => {
    const passages = passagesOf("First part.", "Second part.", "Third part.");
    const total = passages.reduce((sum, p) => sum + p.text.length, 0);

    expect(selectPassages(passages, "unrelated question", total, "en")).toEqual(
      passages,
    );
    expect(selectPassages(passages, "", total + 1000, "en")).toEqual(passages);
  });

  it("adds hits in score order and skips those that do not fit", () => {
    const passages = passagesOf(
      `router router ${pad(76)}`, // 90 chars, second best
      pad(20),
      `router router router ${pad(39)}`, // 60 chars, best
      `router ${pad(23)}`, // 30 chars, third
      pad(100),
    );

    // The best (60) is taken, the second (90) no longer fits, the third (30) does.
    expect(ids(selectPassages(passages, "router", 100, "en"))).toEqual([3, 4]);
  });

  it("returns the chosen passages in article order", () => {
    const passages = passagesOf(
      `router ${pad(23)}`, // weaker match, earlier in the article
      `router router router ${pad(39)}`, // stronger match
      pad(100),
    );

    expect(ids(selectPassages(passages, "router", 100, "en"))).toEqual([1, 2]);
  });

  it("considers only the top RETRIEVAL_TOP_K hits", () => {
    const passages = passagesOf(
      ...Array.from({ length: RETRIEVAL_TOP_K + 2 }, () => `router ${pad(10)}`),
    );
    const total = passages.reduce((sum, p) => sum + p.text.length, 0);

    // There is room for all but one passage, yet only the top six hits are candidates.
    const selected = selectPassages(passages, "router", total - 1, "en");

    expect(ids(selected)).toEqual(
      Array.from({ length: RETRIEVAL_TOP_K }, (_, i) => i + 1),
    );
  });

  it("falls back to the start of the article when nothing matches", () => {
    const passages = passagesOf(pad(40), pad(40), pad(40), pad(40));

    expect(ids(selectPassages(passages, "giraffe", 100, "en"))).toEqual([1, 2]);
  });

  it("stops the fallback at the first passage that does not fit", () => {
    const passages = passagesOf(pad(60), pad(50), pad(30));

    expect(ids(selectPassages(passages, "giraffe", 100, "en"))).toEqual([1]);
  });

  it("falls back to the start when the question has only stopwords", () => {
    const passages = passagesOf(pad(40), `router ${pad(40)}`, pad(40));

    expect(ids(selectPassages(passages, "what is the?", 100, "en"))).toEqual([
      1, 2,
    ]);
    expect(ids(selectPassages(passages, "", 100, "en"))).toEqual([1, 2]);
  });

  it("returns the best hit when no hit fits the budget", () => {
    const passages = passagesOf(pad(50), `router ${pad(193)}`);

    expect(ids(selectPassages(passages, "router", 100, "en"))).toEqual([2]);
  });

  it("returns the first passage when nothing matches and it does not fit", () => {
    const passages = passagesOf(pad(300), pad(10));

    expect(ids(selectPassages(passages, "giraffe", 100, "en"))).toEqual([1]);
    expect(ids(selectPassages(passages, "giraffe", 0, "en"))).toEqual([1]);
  });

  it("never returns an empty list for a non-empty article", () => {
    const passages = passagesOf(pad(300));

    for (const question of ["", "the", "router", "pppppppp"]) {
      for (const budget of [0, 1, 100, 300, 5_000]) {
        expect(
          selectPassages(passages, question, budget, "en").length,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("does not modify the passages it is given", () => {
    const passages = passagesOf(pad(60), `router ${pad(30)}`, pad(60));
    const copy = passages.map((passage) => ({ ...passage }));

    selectPassages(passages, "router", 100, "en");

    expect(passages).toEqual(copy);
  });

  it("does not throw on an invalid language tag", () => {
    const passages = passagesOf(pad(60), `router ${pad(30)}`, pad(60));

    expect(ids(selectPassages(passages, "router", 100, "not a tag!"))).toEqual([
      2,
    ]);
  });

  it("picks the paragraph that answers the question from a split article", () => {
    const article = [
      "Baking bread needs patience. ".repeat(14).trim(),
      "The router should be placed in a central spot, away from thick walls and microwave ovens. "
        .repeat(5)
        .trim(),
      "Football fixtures are published in the summer. ".repeat(9).trim(),
    ].join("\n");
    const passages = splitPassages(article, "en", 500);

    const selected = selectPassages(
      passages,
      "Where should the router be placed?",
      500,
      "en",
    );

    expect(passages).toHaveLength(3);
    expect(selected).toEqual([passages[1]]);
    expect(selected[0]?.text).toContain("central spot");
  });

  it("finds a Turkish answer from a question typed without Turkish characters", () => {
    const article = [
      "Hava bugün güzel olacak ve deniz sakin kalacak. ".repeat(10).trim(),
      "Öğrenciler sınavdan önce her gün düzenli çalışmalıdır. "
        .repeat(8)
        .trim(),
    ].join("\n");
    const passages = splitPassages(article, "tr", 500);

    const selected = selectPassages(passages, "ogrenci sinav", 500, "tr");

    expect(selected.map((p) => p.text).join(" ")).toContain("Öğrenciler");
    expect(selected.map((p) => p.text).join(" ")).not.toContain("deniz sakin");
  });
});
