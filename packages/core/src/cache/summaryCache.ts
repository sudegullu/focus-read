import { z } from "zod";
import {
  SUMMARY_CACHE_MAX_AGE_MS,
  SUMMARY_CACHE_MAX_CHARS,
  SUMMARY_CACHE_MAX_ENTRIES,
} from "../constants";
import { readingViewChunkSchema } from "../ai/schemas/readingViewChunk";

export const cachedSummarySchema = z.object({
  promptVersion: z.string(),
  savedAt: z.number(),
  lastUsedAt: z.number(),
  chunks: z.array(readingViewChunkSchema),
  /** Indexes of action items the user ticked. */
  checkedActionItems: z.array(z.number().int().nonnegative()).default([]),
});
export type CachedSummary = z.infer<typeof cachedSummarySchema>;

const SUMMARY_CACHE_VERSION = 1;

// Any unreadable store starts over empty: it only holds regenerable summaries.
export const summaryCacheSchema = z
  .object({
    version: z.literal(SUMMARY_CACHE_VERSION),
    entries: z.record(z.string(), cachedSummarySchema),
  })
  .catch({ version: SUMMARY_CACHE_VERSION, entries: {} });
export type SummaryCache = z.infer<typeof summaryCacheSchema>;

export const EMPTY_SUMMARY_CACHE: SummaryCache = {
  version: SUMMARY_CACHE_VERSION,
  entries: {},
};

export interface SummaryCacheKeyParts {
  providerId: string;
  model: string;
  promptVersion: string;
  locale: string;
  readingLevel: string;
  /** Exactly the article text sent to the model; a changed page is a new key. */
  inputText: string;
}

/** SHA-256 of everything that shapes the output, so stale summaries are never reused. */
export async function summaryCacheKey(
  parts: SummaryCacheKeyParts,
): Promise<string> {
  const bytes = new TextEncoder().encode(
    JSON.stringify([
      parts.providerId,
      parts.model,
      parts.promptVersion,
      parts.locale,
      parts.readingLevel,
      parts.inputText,
    ]),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function entrySize(entry: CachedSummary): number {
  return JSON.stringify(entry).length;
}

function isFresh(entry: CachedSummary, now: number): boolean {
  return now - entry.savedAt <= SUMMARY_CACHE_MAX_AGE_MS;
}

/** The entry for `key` if present and not expired. */
export function lookupSummary(
  cache: SummaryCache,
  key: string,
  now: number,
): CachedSummary | undefined {
  const entry = cache.entries[key];
  return entry && isFresh(entry, now) ? entry : undefined;
}

/** Marks an entry as just used, for least-recently-used eviction. */
export function touchSummary(
  cache: SummaryCache,
  key: string,
  now: number,
): SummaryCache {
  const entry = cache.entries[key];
  if (!entry) return cache;
  return {
    ...cache,
    entries: { ...cache.entries, [key]: { ...entry, lastUsedAt: now } },
  };
}

/**
 * Adds or replaces an entry, then drops expired entries and the least recently used
 * ones until the count and size caps hold.
 */
export function insertSummary(
  cache: SummaryCache,
  key: string,
  entry: CachedSummary,
  now: number,
): SummaryCache {
  const kept = Object.entries({ ...cache.entries, [key]: entry })
    .filter(([, value]) => isFresh(value, now))
    .sort(([, a], [, b]) => b.lastUsedAt - a.lastUsedAt);

  const entries: Record<string, CachedSummary> = {};
  let size = 0;
  for (const [entryKey, value] of kept) {
    const valueSize = entrySize(value);
    if (Object.keys(entries).length >= SUMMARY_CACHE_MAX_ENTRIES) break;
    if (size + valueSize > SUMMARY_CACHE_MAX_CHARS) continue;
    entries[entryKey] = value;
    size += valueSize;
  }
  return { ...cache, entries };
}

/** Records whether action item `index` of an entry is ticked. */
export function setActionItemChecked(
  cache: SummaryCache,
  key: string,
  index: number,
  checked: boolean,
): SummaryCache {
  const entry = cache.entries[key];
  if (!entry) return cache;
  const others = entry.checkedActionItems.filter((item) => item !== index);
  const checkedActionItems = checked
    ? [...others, index].sort((a, b) => a - b)
    : others;
  return {
    ...cache,
    entries: { ...cache.entries, [key]: { ...entry, checkedActionItems } },
  };
}
