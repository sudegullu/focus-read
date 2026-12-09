import { describe, expect, it } from "vitest";
import {
  SUMMARY_CACHE_MAX_AGE_MS,
  SUMMARY_CACHE_MAX_ENTRIES,
} from "../constants";
import {
  type CachedSummary,
  EMPTY_SUMMARY_CACHE,
  insertSummary,
  lookupSummary,
  setActionItemChecked,
  summaryCacheKey,
  summaryCacheSchema,
  touchSummary,
} from "./summaryCache";

const NOW = 1_000_000_000_000;

function entry(overrides: Partial<CachedSummary> = {}): CachedSummary {
  return {
    promptVersion: "v3",
    savedAt: NOW,
    lastUsedAt: NOW,
    chunks: [{ type: "tldr", text: "Gist" }],
    checkedActionItems: [],
    ...overrides,
  };
}

const parts = {
  providerId: "nvidia",
  model: "m",
  promptVersion: "v3",
  locale: "tr",
  readingLevel: "standard",
  inputText: "Article.",
};

describe("summaryCacheKey", () => {
  it("is stable for the same inputs", async () => {
    expect(await summaryCacheKey(parts)).toBe(await summaryCacheKey(parts));
    expect(await summaryCacheKey(parts)).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each([
    ["providerId", "groq"],
    ["model", "other"],
    ["promptVersion", "v4"],
    ["locale", "en"],
    ["readingLevel", "simple"],
    ["inputText", "Article, edited."],
  ])("changes when %s changes", async (field, value) => {
    expect(await summaryCacheKey({ ...parts, [field]: value })).not.toBe(
      await summaryCacheKey(parts),
    );
  });
});

describe("summary cache", () => {
  it("finds fresh entries and ignores expired ones", () => {
    const cache = insertSummary(EMPTY_SUMMARY_CACHE, "k", entry(), NOW);

    expect(lookupSummary(cache, "k", NOW)).toEqual(entry());
    expect(
      lookupSummary(cache, "k", NOW + SUMMARY_CACHE_MAX_AGE_MS + 1),
    ).toBeUndefined();
    expect(lookupSummary(cache, "missing", NOW)).toBeUndefined();
  });

  it("evicts the least recently used entries beyond the count cap", () => {
    let cache = EMPTY_SUMMARY_CACHE;
    for (let i = 0; i <= SUMMARY_CACHE_MAX_ENTRIES; i++) {
      cache = insertSummary(
        cache,
        `k${String(i)}`,
        entry({ lastUsedAt: NOW + i }),
        NOW + i,
      );
    }

    expect(Object.keys(cache.entries)).toHaveLength(SUMMARY_CACHE_MAX_ENTRIES);
    expect(cache.entries.k0).toBeUndefined();
    expect(
      cache.entries[`k${String(SUMMARY_CACHE_MAX_ENTRIES)}`],
    ).toBeDefined();
  });

  it("keeps a touched entry over newer untouched ones", () => {
    let cache = insertSummary(EMPTY_SUMMARY_CACHE, "old", entry(), NOW);
    for (let i = 1; i < SUMMARY_CACHE_MAX_ENTRIES; i++) {
      cache = insertSummary(
        cache,
        `k${String(i)}`,
        entry({ lastUsedAt: NOW + i }),
        NOW + i,
      );
    }
    cache = touchSummary(cache, "old", NOW + SUMMARY_CACHE_MAX_ENTRIES);
    cache = insertSummary(
      cache,
      "newest",
      entry({ lastUsedAt: NOW + SUMMARY_CACHE_MAX_ENTRIES }),
      NOW + SUMMARY_CACHE_MAX_ENTRIES,
    );

    expect(cache.entries.old).toBeDefined();
    expect(cache.entries.k1).toBeUndefined();
  });

  it("drops expired entries when inserting", () => {
    const cache = insertSummary(
      insertSummary(EMPTY_SUMMARY_CACHE, "stale", entry(), NOW),
      "fresh",
      entry({ savedAt: NOW + SUMMARY_CACHE_MAX_AGE_MS + 1 }),
      NOW + SUMMARY_CACHE_MAX_AGE_MS + 1,
    );

    expect(Object.keys(cache.entries)).toEqual(["fresh"]);
  });

  it("records ticked action items in numeric order", () => {
    let cache = insertSummary(EMPTY_SUMMARY_CACHE, "k", entry(), NOW);
    cache = setActionItemChecked(cache, "k", 10, true);
    cache = setActionItemChecked(cache, "k", 2, true);
    expect(cache.entries.k?.checkedActionItems).toEqual([2, 10]);

    cache = setActionItemChecked(cache, "k", 10, false);
    expect(cache.entries.k?.checkedActionItems).toEqual([2]);
  });

  it("starts over when the stored cache is unreadable", () => {
    expect(summaryCacheSchema.parse("garbage")).toEqual(EMPTY_SUMMARY_CACHE);
    expect(summaryCacheSchema.parse({ version: 1, entries: { k: 5 } })).toEqual(
      EMPTY_SUMMARY_CACHE,
    );
  });
});
