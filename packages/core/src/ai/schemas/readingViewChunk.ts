import { z } from "zod";
import { MAX_CHUNK_TEXT_CHARS } from "../../constants";

export const tldrChunkSchema = z.object({
  type: z.literal("tldr"),
  text: z.string().trim().min(1).max(MAX_CHUNK_TEXT_CHARS),
});

export const readingViewChunkSchema = z.discriminatedUnion("type", [
  tldrChunkSchema,
]);

export type ReadingViewChunk = z.infer<typeof readingViewChunkSchema>;
