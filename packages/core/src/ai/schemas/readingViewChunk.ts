import { z } from "zod";
import {
  MAX_CHUNK_TEXT_CHARS,
  MAX_KEY_POINTS_PER_SECTION,
} from "../../constants";

const text = z.string().trim().min(1).max(MAX_CHUNK_TEXT_CHARS);

export const tldrChunkSchema = z.object({
  type: z.literal("tldr"),
  text,
});

export const actionItemChunkSchema = z.object({
  type: z.literal("actionItem"),
  text,
});

export const sectionChunkSchema = z.object({
  type: z.literal("section"),
  title: text,
  summary: text,
  // Models sometimes over-deliver; keep the first few instead of rejecting the section.
  keyPoints: z
    .array(text)
    .default([])
    .transform((points) => points.slice(0, MAX_KEY_POINTS_PER_SECTION)),
});

export const keyTermChunkSchema = z.object({
  type: z.literal("keyTerm"),
  term: text,
  explanation: text,
});

export const readingViewChunkSchema = z.discriminatedUnion("type", [
  tldrChunkSchema,
  actionItemChunkSchema,
  sectionChunkSchema,
  keyTermChunkSchema,
]);

export type ReadingViewChunk = z.infer<typeof readingViewChunkSchema>;
export type SectionChunk = z.infer<typeof sectionChunkSchema>;
export type KeyTermChunk = z.infer<typeof keyTermChunkSchema>;
