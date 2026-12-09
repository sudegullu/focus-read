import { describe, expect, it } from "vitest";
import { createBm25Index } from "./bm25";
import type { Passage } from "./passages";

function passagesOf(...texts: string[]): Passage[] {
  return texts.map((text, index) => ({
    id: index + 1,
    start: 0,
    end: text.length,
    text,
  }));
}

const ROUTER_CORPUS = passagesOf(
  "Preheat the oven and bake the bread for forty minutes until golden.",
  "To reset the router, hold the small button for ten seconds. The router password returns to the default printed on the label.",
  "The football season starts in August with a long list of fixtures.",
);

describe("createBm25Index", () => {
  it("ranks the passage containing the query terms first", () => {
    const results = createBm25Index(ROUTER_CORPUS, "en").search(
      "How do I reset the router password?",
      3,
    );

    expect(results[0]?.passage.id).toBe(2);
    expect(results.map((r) => r.passage.id)).toEqual([2]);
  });

  it("returns only passages with a score above zero, best first", () => {
    const passages = passagesOf(
      "cats and dogs",
      "dogs only here",
      "nothing relevant at all",
      "cats cats cats",
    );
    const results = createBm25Index(passages, "en").search("cats dogs", 10);

    expect(results.map((r) => r.passage.id)).not.toContain(3);
    expect(results.every((r) => r.score > 0)).toBe(true);
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1]!.score).toBeGreaterThanOrEqual(results[i]!.score);
    }
  });

  it("finds Turkish text with a query typed without Turkish characters", () => {
    const passages = passagesOf(
      "Hava bugün çok güzel, deniz kenarında yürüyüş yaptık.",
      "Öğrenciler sınavdan önce her gün düzenli çalışmalıdır.",
    );
    const results = createBm25Index(passages, "tr").search("ogrenci", 3);

    expect(results.map((r) => r.passage.id)).toEqual([2]);
  });

  it("matches across word endings and capitalization", () => {
    const passages = passagesOf("Students study hard.", "A calm evening.");
    const results = createBm25Index(passages, "en").search("STUDENT", 3);

    expect(results.map((r) => r.passage.id)).toEqual([1]);
  });

  it("breaks ties by lower id, whatever the input order", () => {
    const [first, second, third] = passagesOf(
      "the router blinks",
      "the router blinks",
      "the router blinks",
    );
    const index = createBm25Index([third!, first!, second!], "en");

    expect(index.search("router", 3).map((r) => r.passage.id)).toEqual([
      1, 2, 3,
    ]);
    expect(index.search("router", 2).map((r) => r.passage.id)).toEqual([1, 2]);
  });

  it("returns an empty list for k <= 0", () => {
    const index = createBm25Index(ROUTER_CORPUS, "en");

    expect(index.search("router", 0)).toEqual([]);
    expect(index.search("router", -3)).toEqual([]);
    expect(index.search("router", Number.NaN)).toEqual([]);
  });

  it("returns an empty list for an empty index", () => {
    expect(createBm25Index([], "en").search("router", 5)).toEqual([]);
  });

  it("returns an empty list for a query with no terms", () => {
    const index = createBm25Index(ROUTER_CORPUS, "en");

    expect(index.search("the and of", 5)).toEqual([]);
    expect(index.search("", 5)).toEqual([]);
    expect(index.search("?! ...", 5)).toEqual([]);
  });

  it("returns an empty list when no passage has any term", () => {
    expect(createBm25Index(ROUTER_CORPUS, "en").search("giraffe", 5)).toEqual(
      [],
    );
  });

  it("copes with passages that have no terms at all", () => {
    const passages = passagesOf("the and of", "", "router");

    expect(createBm25Index(passages, "en").search("router", 5)).toHaveLength(1);
    expect(
      createBm25Index(passagesOf("the", "of"), "en").search("router", 5),
    ).toEqual([]);
  });

  it("does not change scores when query words are repeated", () => {
    const index = createBm25Index(ROUTER_CORPUS, "en");
    const once = index.search("router password", 3);

    expect(index.search("router router password password router", 3)).toEqual(
      once,
    );
    expect(index.search("Router ROUTER routers", 3)).toEqual(
      index.search("router", 3),
    );
  });

  it("limits the number of results to k", () => {
    const passages = passagesOf(
      "router",
      "router one",
      "router two",
      "router three",
    );

    expect(createBm25Index(passages, "en").search("router", 2)).toHaveLength(2);
    expect(createBm25Index(passages, "en").search("router", 99)).toHaveLength(
      4,
    );
  });

  it("weighs rare terms above common ones", () => {
    const passages = passagesOf(
      "router router router",
      "zebra",
      "router",
      "router",
    );
    const results = createBm25Index(passages, "en").search("router zebra", 4);

    expect(results[0]?.passage.id).toBe(2);
  });

  it("prefers the shorter passage when term counts are equal", () => {
    const passages = passagesOf(
      "router and a great many other unrelated words fill this passage up",
      "router",
    );
    const results = createBm25Index(passages, "en").search("router", 2);

    expect(results.map((r) => r.passage.id)).toEqual([2, 1]);
  });

  it("does not throw on an invalid language tag", () => {
    const index = createBm25Index(ROUTER_CORPUS, "not a tag!");

    expect(index.search("router", 3).map((r) => r.passage.id)).toEqual([2]);
  });
});
