import { MAX_INVALID_OUTPUT_RETRIES, OUTPUT_LIMITS } from "../constants";
import { AIProviderError } from "./errors";
import { buildReadingViewMessages } from "./prompts/v3";
import {
  type ReadingViewChunk,
  readingViewChunkSchema,
} from "./schemas/readingViewChunk";
import { parseJsonStream } from "./stream/jsonLines";
import type { ChatMessage, GenerationOptions, ReadingViewInput } from "./types";

export type TextStreamer = (
  messages: ChatMessage[],
  options: GenerationOptions,
) => AsyncIterable<string>;

/**
 * Streams validated reading view chunks, capped per type and reading level. If an attempt yields nothing
 * usable, retries up to MAX_INVALID_OUTPUT_RETRIES times, then fails with `invalid_output`.
 * Once anything has been shown, it never retries (that would duplicate content).
 */
export async function* streamReadingView(
  streamText: TextStreamer,
  input: ReadingViewInput,
  options: GenerationOptions,
): AsyncGenerator<ReadingViewChunk> {
  const messages = buildReadingViewMessages(input);
  const limits = OUTPUT_LIMITS[input.readingLevel];
  const maxPerType: Record<ReadingViewChunk["type"], number> = {
    tldr: limits.tldr,
    actionItem: limits.actionItem,
    section: limits.section,
    keyTerm: limits.keyTerm,
  };

  for (let attempt = 0; attempt <= MAX_INVALID_OUTPUT_RETRIES; attempt++) {
    const counts: Record<ReadingViewChunk["type"], number> = {
      tldr: 0,
      actionItem: 0,
      section: 0,
      keyTerm: 0,
    };
    for await (const chunk of parseJsonStream(
      streamText(messages, options),
      readingViewChunkSchema,
    )) {
      if (counts[chunk.type] >= maxPerType[chunk.type]) continue;
      counts[chunk.type]++;
      yield chunk.type === "section"
        ? {
            ...chunk,
            keyPoints: chunk.keyPoints.slice(0, limits.keyPointsPerSection),
          }
        : chunk;
    }
    if (Object.values(counts).some((count) => count > 0)) return;
  }

  throw new AIProviderError("invalid_output");
}
