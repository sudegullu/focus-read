import { MAX_INVALID_OUTPUT_RETRIES, MAX_TLDR_ITEMS } from "../constants";
import { AIProviderError } from "./errors";
import { buildReadingViewMessages } from "./prompts/v1";
import {
  type ReadingViewChunk,
  readingViewChunkSchema,
} from "./schemas/readingViewChunk";
import { parseJsonLines } from "./stream/jsonLines";
import type { ChatMessage, GenerationOptions, ReadingViewInput } from "./types";

export type TextStreamer = (
  messages: ChatMessage[],
  options: GenerationOptions,
) => AsyncIterable<string>;

/**
 * Streams validated reading view chunks. If the model produces no usable TL;DR,
 * retries up to MAX_INVALID_OUTPUT_RETRIES times, then fails with `invalid_output`.
 */
export async function* streamReadingView(
  streamText: TextStreamer,
  input: ReadingViewInput,
  options: GenerationOptions,
): AsyncGenerator<ReadingViewChunk> {
  const messages = buildReadingViewMessages(input);

  for (let attempt = 0; attempt <= MAX_INVALID_OUTPUT_RETRIES; attempt++) {
    let tldrCount = 0;
    for await (const chunk of parseJsonLines(
      streamText(messages, options),
      readingViewChunkSchema,
    )) {
      if (tldrCount >= MAX_TLDR_ITEMS) continue;
      tldrCount++;
      yield chunk;
    }
    if (tldrCount > 0) return;
  }

  throw new AIProviderError("invalid_output");
}
