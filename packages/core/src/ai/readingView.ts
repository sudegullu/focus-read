import {
  MAX_INVALID_OUTPUT_RETRIES,
  MAX_SECTIONS,
  MAX_TLDR_ITEMS,
} from "../constants";
import { AIProviderError } from "./errors";
import { buildReadingViewMessages } from "./prompts/v2";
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

const LIMITS: Record<ReadingViewChunk["type"], number> = {
  tldr: MAX_TLDR_ITEMS,
  section: MAX_SECTIONS,
};

/**
 * Streams validated reading view chunks, capped per type. If an attempt yields nothing
 * usable, retries up to MAX_INVALID_OUTPUT_RETRIES times, then fails with `invalid_output`.
 * Once anything has been shown, it never retries (that would duplicate content).
 */
export async function* streamReadingView(
  streamText: TextStreamer,
  input: ReadingViewInput,
  options: GenerationOptions,
): AsyncGenerator<ReadingViewChunk> {
  const messages = buildReadingViewMessages(input);

  for (let attempt = 0; attempt <= MAX_INVALID_OUTPUT_RETRIES; attempt++) {
    const counts: Record<ReadingViewChunk["type"], number> = {
      tldr: 0,
      section: 0,
    };
    for await (const chunk of parseJsonStream(
      streamText(messages, options),
      readingViewChunkSchema,
    )) {
      if (counts[chunk.type] >= LIMITS[chunk.type]) continue;
      counts[chunk.type]++;
      yield chunk;
    }
    if (counts.tldr + counts.section > 0) return;
  }

  throw new AIProviderError("invalid_output");
}
