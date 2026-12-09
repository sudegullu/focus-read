import {
  MAX_INVALID_OUTPUT_RETRIES,
  QA_MAX_ANSWER_LINES,
  QA_OUTPUT_TOKENS,
} from "../constants";
import { AIProviderError } from "./errors";
import { buildAnswerMessages } from "./prompts/qaV1";
import { type AnswerChunk, answerChunkSchema } from "./schemas/answerChunk";
import { parseJsonStream } from "./stream/jsonLines";
import type { TextStreamer } from "./readingView";
import type { AnswerInput, GenerationOptions } from "./types";

/**
 * Streams the validated answer: at most QA_MAX_ANSWER_LINES lines, each citing only
 * passages that were actually sent (no repeats, in the model's order), or a single
 * `notFound`. If an attempt yields nothing usable, retries up to
 * MAX_INVALID_OUTPUT_RETRIES times, then fails with `invalid_output`. Once anything has
 * been yielded, it never retries (that would duplicate content).
 */
export async function* streamAnswer(
  streamText: TextStreamer,
  input: AnswerInput,
  options: GenerationOptions,
): AsyncGenerator<AnswerChunk> {
  const messages = buildAnswerMessages(input);
  const limited = { ...options, maxOutputTokens: QA_OUTPUT_TOKENS };
  const knownIds = new Set(input.passages.map((passage) => passage.id));

  for (let attempt = 0; attempt <= MAX_INVALID_OUTPUT_RETRIES; attempt++) {
    let lines = 0;
    for await (const chunk of parseJsonStream(
      streamText(messages, limited),
      answerChunkSchema,
    )) {
      if (chunk.type === "notFound") {
        // "Not found" after real answer lines contradicts them; keep the answer.
        if (lines > 0) continue;
        yield chunk;
        return;
      }
      if (lines >= QA_MAX_ANSWER_LINES) continue;
      lines++;
      yield {
        ...chunk,
        sources: [...new Set(chunk.sources.filter((id) => knownIds.has(id)))],
      };
    }
    if (lines > 0) return;
  }

  throw new AIProviderError("invalid_output");
}
