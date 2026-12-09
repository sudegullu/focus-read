import { z } from "zod";
import {
  AI_FIRST_RESPONSE_TIMEOUT_MS,
  AI_IDLE_TIMEOUT_MS,
  DEFAULT_OUTPUT_TOKENS,
  ERROR_BODY_MAX_CHARS,
  GENERATION_TEMPERATURE,
  KEY_VALIDATION_TIMEOUT_MS,
} from "../../constants";
import {
  type AIErrorCode,
  AIProviderError,
  isAbortError,
  toFailure,
} from "../errors";
import { modelInfo, uniqueSortedModels } from "../models";
import { streamAnswer } from "../answer";
import { streamReadingView } from "../readingView";
import { parseSSE } from "../stream/sse";
import { createIdleTimeout, readTextStream } from "../stream/textStream";
import type {
  AIProvider,
  ChatMessage,
  GenerationOptions,
  KeyValidationResult,
  ModelInfo,
  ModelListResult,
  ProviderDeps,
} from "../types";

export const GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta";

/** Newer Gemini models think before answering; thinking counts toward the limit. */
const GEMINI_THINKING_TOKENS = 4_096;

/** Smallest limit sent, so thinking never crowds out a short answer. */
const GEMINI_MIN_OUTPUT_TOKENS = 8_192;

/** Page size for the model list (the API maximum). */
const MODEL_PAGE_SIZE = 1_000;

/** Output stopped by Google's safety or policy filters. */
const BLOCKED_FINISH_REASONS: ReadonlySet<string> = new Set([
  "SAFETY",
  "RECITATION",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
]);

const streamChunkSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  text: z.string().nullish(),
                  thought: z.boolean().nullish(),
                }),
              )
              .nullish(),
          })
          .nullish(),
        finishReason: z.string().nullish(),
      }),
    )
    .nullish(),
  promptFeedback: z.object({ blockReason: z.string().nullish() }).nullish(),
});

const modelPageSchema = z.object({
  models: z
    .array(
      z.object({
        name: z.string(),
        supportedGenerationMethods: z.array(z.string()).nullish(),
        inputTokenLimit: z.number().nullish(),
      }),
    )
    .default([]),
  nextPageToken: z.string().nullish(),
});

/** Google Gemini (AI Studio keys). No default model: users pick from the live list. */
export function createGeminiProvider(deps: ProviderDeps): AIProvider {
  async function* streamText(
    messages: ChatMessage[],
    options: GenerationOptions,
  ): AsyncGenerator<string> {
    const idle = createIdleTimeout(
      AI_IDLE_TIMEOUT_MS,
      options.signal,
      AI_FIRST_RESPONSE_TIMEOUT_MS,
    );
    try {
      if (options.model === undefined) {
        throw new AIProviderError("model_unavailable");
      }
      const system = messages
        .filter((message) => message.role === "system")
        .map((message) => ({ text: message.content }));
      const user = messages
        .filter((message) => message.role === "user")
        .map((message) => ({ text: message.content }));

      const response = await deps.fetch(
        `${GEMINI_BASE_URL}/models/${encodeURIComponent(bareModelId(options.model))}:streamGenerateContent?alt=sse`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": options.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: system },
            contents: [{ role: "user", parts: user }],
            generationConfig: {
              temperature: GENERATION_TEMPERATURE,
              maxOutputTokens: Math.max(
                GEMINI_MIN_OUTPUT_TOKENS,
                (options.maxOutputTokens ?? DEFAULT_OUTPUT_TOKENS) +
                  GEMINI_THINKING_TOKENS,
              ),
            },
          }),
          signal: idle.signal,
        },
      );
      if (!response.ok) throw await errorFromResponse(response);
      if (!response.body) throw new AIProviderError("unknown");

      for await (const event of parseSSE(
        readTextStream(response.body, idle.touch),
      )) {
        yield* textFromChunk(event.data);
      }
    } catch (error) {
      throw toProviderError(error, idle.timedOut);
    } finally {
      idle.dispose();
    }
  }

  return {
    id: "gemini",

    async validateKey(
      key: string,
      signal?: AbortSignal,
    ): Promise<KeyValidationResult> {
      // Listing models needs a valid key but costs no tokens or quota.
      const result = await this.listModels(key, signal);
      return result.ok ? { ok: true } : result;
    },

    async listModels(
      key: string,
      signal?: AbortSignal,
    ): Promise<ModelListResult> {
      const idle = createIdleTimeout(KEY_VALIDATION_TIMEOUT_MS, signal);
      try {
        const models: ModelInfo[] = [];
        let pageToken: string | undefined;
        do {
          const query = new URLSearchParams({
            pageSize: String(MODEL_PAGE_SIZE),
          });
          if (pageToken) query.set("pageToken", pageToken);
          const response = await deps.fetch(
            `${GEMINI_BASE_URL}/models?${query.toString()}`,
            { headers: { "x-goog-api-key": key }, signal: idle.signal },
          );
          if (!response.ok) throw await errorFromResponse(response);
          const page = modelPageSchema.safeParse(await response.json());
          if (!page.success) throw new AIProviderError("unknown");
          for (const model of page.data.models) {
            if (model.supportedGenerationMethods?.includes("generateContent")) {
              models.push(
                modelInfo(bareModelId(model.name), model.inputTokenLimit),
              );
            }
          }
          pageToken = page.data.nextPageToken ?? undefined;
        } while (pageToken);
        return { ok: true, models: uniqueSortedModels(models) };
      } catch (error) {
        const providerError = toProviderError(error, idle.timedOut);
        if (!(providerError instanceof AIProviderError)) throw providerError;
        return toFailure(providerError);
      } finally {
        idle.dispose();
      }
    },

    generateReadingView(input, options) {
      return streamReadingView(streamText, input, options);
    },

    answerQuestion(input, options) {
      return streamAnswer(streamText, input, options);
    },
  };
}

/** Google's docs and API use "models/<id>"; the URL path needs the bare id. */
function bareModelId(model: string): string {
  return model.replace(/^models\//, "");
}

/** Visible text from one streamed chunk; hidden "thought" parts are skipped. */
function* textFromChunk(data: string): Generator<string> {
  let json: unknown;
  try {
    json = JSON.parse(data);
  } catch {
    return;
  }
  const parsed = streamChunkSchema.safeParse(json);
  if (!parsed.success) return;
  if (parsed.data.promptFeedback?.blockReason) {
    throw new AIProviderError("refused");
  }
  const candidate = parsed.data.candidates?.[0];
  for (const part of candidate?.content?.parts ?? []) {
    if (part.text && !part.thought) yield part.text;
  }
  if (
    candidate?.finishReason &&
    BLOCKED_FINISH_REASONS.has(candidate.finishReason)
  ) {
    throw new AIProviderError("refused");
  }
}

/** Google reports the wait as `"retryDelay": "30s"` inside the error details. */
function parseRetryDelay(body: string): number | undefined {
  const match = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body);
  return match?.[1] === undefined
    ? undefined
    : Math.ceil(Number(match[1]) * 1_000);
}

function codeForResponse(status: number, body: string): AIErrorCode {
  // An invalid key is a 400 with reason API_KEY_INVALID, not a 401.
  if (/API_KEY_INVALID|API key not valid/i.test(body)) return "invalid_key";
  // A malformed or unsupported model id is also a 400.
  if (
    /model name format|is not found for API version|not supported for generateContent/i.test(
      body,
    )
  ) {
    return "model_unavailable";
  }
  switch (status) {
    case 401:
    case 403:
      return "invalid_key";
    case 404:
      return "model_unavailable";
    case 413:
      return "input_too_long";
    case 503:
      // "The model is overloaded" / high demand: temporary, like a rate limit.
      return "rate_limited";
    case 429:
      // Free-tier daily limits and per-minute limits both use RESOURCE_EXHAUSTED.
      return /per day|daily|billing/i.test(body)
        ? "quota_exceeded"
        : "rate_limited";
    default:
      if (/exceeds the maximum number of tokens|too long/i.test(body)) {
        return "input_too_long";
      }
      return "unknown";
  }
}

async function errorFromResponse(response: Response): Promise<AIProviderError> {
  const body = (await response.text().catch(() => "")).slice(
    0,
    ERROR_BODY_MAX_CHARS,
  );
  // The status is enough for diagnostics; the body may echo request content.
  const cause = new Error(`HTTP ${response.status}`);
  const code = codeForResponse(response.status, body);
  const retryAfterMs =
    code === "rate_limited" ? parseRetryDelay(body) : undefined;
  return retryAfterMs === undefined
    ? new AIProviderError(code, { cause })
    : new AIProviderError(code, { cause, retryAfterMs });
}

function toProviderError(error: unknown, timedOut: boolean): unknown {
  if (error instanceof AIProviderError) return error;
  if (timedOut) return new AIProviderError("timeout", { cause: error });
  if (isAbortError(error)) return error;
  if (error instanceof TypeError) {
    return new AIProviderError("network", { cause: error });
  }
  return new AIProviderError("unknown", { cause: error });
}
