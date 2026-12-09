import {
  type CachedSummary,
  EMPTY_SUMMARY_CACHE,
  insertSummary,
  lookupSummary,
  PROMPT_VERSION,
  type ReadingViewChunk,
  setActionItemChecked,
  type SummaryCache,
  summaryCacheSchema,
  type SummaryStore,
  touchSummary,
} from "@focusread/core";
import { storage } from "wxt/utils/storage";

// Saved summaries live in storage.local only (this device, never synced). Background only:
// it is the single writer, so read-modify-write needs no locking.
const cacheItem = storage.defineItem<unknown>("local:summaryCache");

async function readCache(): Promise<SummaryCache> {
  return summaryCacheSchema.parse(await cacheItem.getValue());
}

async function writeCache(cache: SummaryCache): Promise<void> {
  await cacheItem.setValue(cache);
}

export const summaryStore: SummaryStore = {
  async get(key: string): Promise<CachedSummary | undefined> {
    const now = Date.now();
    const cache = await readCache();
    const entry = lookupSummary(cache, key, now);
    if (entry) await writeCache(touchSummary(cache, key, now));
    return entry;
  },

  async save(key: string, chunks: ReadingViewChunk[]): Promise<void> {
    const now = Date.now();
    await writeCache(
      insertSummary(
        await readCache(),
        key,
        {
          promptVersion: PROMPT_VERSION,
          savedAt: now,
          lastUsedAt: now,
          chunks,
          checkedActionItems: [],
        },
        now,
      ),
    );
  },
};

export async function setSavedActionItemChecked(
  key: string,
  index: number,
  checked: boolean,
): Promise<void> {
  await writeCache(
    setActionItemChecked(await readCache(), key, index, checked),
  );
}

export async function countSavedSummaries(): Promise<number> {
  return Object.keys((await readCache()).entries).length;
}

export async function clearSavedSummaries(): Promise<void> {
  await writeCache(EMPTY_SUMMARY_CACHE);
}
