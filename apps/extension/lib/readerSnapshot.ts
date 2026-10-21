import {
  appErrorCodeSchema,
  keyTermChunkSchema,
  READING_LEVELS,
  sectionChunkSchema,
} from "@focusread/core";
import { browser } from "wxt/browser";
import { storage } from "wxt/utils/storage";
import { z } from "zod";

// Hands a reading view from the side panel to the separate reader page. Session storage:
// this browser only, never synced, cleared when the browser closes.

/** Older snapshots beyond this many are dropped. */
const MAX_SNAPSHOTS = 10;

const summaryStateSchema = z.object({
  status: z.enum(["streaming", "done"]),
  tldr: z.array(z.string()),
  actionItems: z.array(z.string()),
  sections: z.array(sectionChunkSchema),
  keyTerms: z.array(keyTermChunkSchema),
  savedAt: z.number().optional(),
  cacheKey: z.string().optional(),
  checkedActionItems: z.array(z.number().int().nonnegative()),
});

const errorStateSchema = z.object({
  status: z.literal("error"),
  code: appErrorCodeSchema,
  retryAfterMs: z.number().optional(),
});

export const readerSnapshotSchema = z.object({
  createdAt: z.number(),
  sourceUrl: z.string().optional(),
  readingLevel: z.enum(READING_LEVELS),
  article: z.object({
    title: z.string(),
    wordCount: z.number().int().nonnegative(),
    text: z.string(),
    lang: z.string().optional(),
  }),
  parts: z.array(
    z.object({
      start: z.number().int().nonnegative(),
      end: z.number().int().nonnegative(),
      awaitingText: z.boolean(),
      ai: z.union([summaryStateSchema, errorStateSchema]),
    }),
  ),
});
export type ReaderSnapshot = z.infer<typeof readerSnapshotSchema>;

const snapshotsItem = storage.defineItem<unknown>("session:readerSnapshots");

async function readAll(): Promise<Record<string, ReaderSnapshot>> {
  const parsed = z
    .record(z.string(), readerSnapshotSchema)
    .safeParse(await snapshotsItem.getValue());
  return parsed.success ? parsed.data : {};
}

/** Stores a snapshot and opens it in a new tab. */
export async function openReaderPage(snapshot: ReaderSnapshot): Promise<void> {
  const id = crypto.randomUUID();
  const kept = Object.entries(await readAll())
    .sort(([, a], [, b]) => b.createdAt - a.createdAt)
    .slice(0, MAX_SNAPSHOTS - 1);
  await snapshotsItem.setValue(Object.fromEntries([...kept, [id, snapshot]]));
  const url = new URL(browser.runtime.getURL("/reader.html"));
  url.searchParams.set("id", id);
  await browser.tabs.create({ url: url.href });
}

export async function getReaderSnapshot(
  id: string,
): Promise<ReaderSnapshot | undefined> {
  return (await readAll())[id];
}
