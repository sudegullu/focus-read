import { z } from "zod";
import { MAX_CHUNK_TEXT_CHARS, QA_MAX_SOURCES_PER_LINE } from "../../constants";

export const answerLineChunkSchema = z.object({
  type: z.literal("answer"),
  text: z.string().trim().min(1).max(MAX_CHUNK_TEXT_CHARS),
  // Ids of the passages the line is based on. Models sometimes over-deliver; keep the
  // first few instead of rejecting the line.
  sources: z
    .array(z.number().int().positive())
    .default([])
    .transform((ids) => ids.slice(0, QA_MAX_SOURCES_PER_LINE)),
});

/** The passages do not answer the question. */
export const notFoundChunkSchema = z.object({ type: z.literal("notFound") });

export const answerChunkSchema = z.discriminatedUnion("type", [
  answerLineChunkSchema,
  notFoundChunkSchema,
]);

export type AnswerChunk = z.infer<typeof answerChunkSchema>;
export type AnswerLineChunk = z.infer<typeof answerLineChunkSchema>;
