import Anthropic from "@anthropic-ai/sdk";
import {
  AI_FIRST_RESPONSE_TIMEOUT_MS,
  AI_IDLE_TIMEOUT_MS,
  DEFAULT_OUTPUT_TOKENS,
  KEY_VALIDATION_TIMEOUT_MS,
} from "../../constants";
import {
  type AIErrorCode,
  AIProviderError,
  isAbortError,
  toFailure,
} from "../errors";
import { parseRetryAfter } from "../http/retryAfter";
import { modelInfo, uniqueSortedModels } from "../models";
import { streamAnswer } from "../answer";
import { streamReadingView } from "../readingView";
import { ANTHROPIC_DEFAULT_MODEL } from "./catalog";
import { createIdleTimeout } from "../stream/textStream";
import type {
  AIProvider,
  ChatMessage,
  GenerationOptions,
  KeyValidationResult,
  ModelInfo,
  ModelListResult,
  ProviderDeps,
} from "../types";

/** Thinking (always on for Opus 5.5) counts toward max_tokens; room on top of the answer. */
const ANTHROPIC_THINKING_TOKENS = 8_000;

/** Smallest max_tokens sent, so thinking never crowds out a short answer. */
const ANTHROPIC_MIN_OUTPUT_TOKENS = 16_000;

/** A reading view is latency-sensitive summarization, which does well at low effort. */
const READING_VIEW_EFFORT = "low";

/**
 * No SDK retries: it would silently wait out `retry-after` (seconds) on 429/529, while the
 * panel should say "try again in N seconds" right away.
 */
const ANTHROPIC_MAX_RETRIES = 0;

/** Anthropic's "overloaded" status: temporary, so treated like a rate limit. */
const HTTP_OVERLOADED = 529;

/**
 * Models that accept server-side refusal fallbacks (`fallbacks: "default"`): if the model
 * declines, the API re-runs the request on a fallback model within the same call.
 */
const SERVER_FALLBACK_MODELS: ReadonlySet<string> = new Set([
  "claude-fable-5-1",
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
]);
const SERVER_FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Anthropic Claude via the official SDK, called directly from the service worker. */
export function createAnthropicProvider(deps: ProviderDeps): AIProvider {
  const client = (apiKey: string) =>
    new Anthropic({
      apiKey,
      fetch: deps.fetch,
      // Sends `anthropic-dangerous-direct-browser-access: true`. The key belongs to the
      // user and never leaves their browser except to Anthropic.
      dangerouslyAllowBrowser: true,
      maxRetries: ANTHROPIC_MAX_RETRIES,
    });

  async function* streamText(
    messages: ChatMessage[],
    options: GenerationOptions,
  ): AsyncGenerator<string> {
    const model = options.model ?? ANTHROPIC_DEFAULT_MODEL;
    const system = messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n");
    const userMessages = messages
      .filter((message) => message.role === "user")
      .map((message) => ({ role: "user" as const, content: message.content }));
    const idle = createIdleTimeout(
      AI_IDLE_TIMEOUT_MS,
      options.signal,
      AI_FIRST_RESPONSE_TIMEOUT_MS,
    );

    try {
      const stream = await client(options.apiKey).beta.messages.create(
        {
          model,
          max_tokens: Math.max(
            ANTHROPIC_MIN_OUTPUT_TOKENS,
            (options.maxOutputTokens ?? DEFAULT_OUTPUT_TOKENS) +
              ANTHROPIC_THINKING_TOKENS,
          ),
          system,
          messages: userMessages,
          output_config: { effort: READING_VIEW_EFFORT },
          stream: true,
          ...(SERVER_FALLBACK_MODELS.has(model) && {
            betas: [SERVER_FALLBACK_BETA],
            fallbacks: "default",
          }),
        },
        { signal: idle.signal },
      );

      for await (const event of stream) {
        // Thinking deltas count as activity too, even though they carry no text.
        idle.touch();
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          yield event.delta.text;
        } else if (
          event.type === "message_delta" &&
          event.delta.stop_reason === "refusal"
        ) {
          throw new AIProviderError("refused");
        }
      }
    } catch (error) {
      throw toProviderError(error, idle.timedOut);
    } finally {
      idle.dispose();
    }
  }

  async function listModelIds(
    key: string,
    signal?: AbortSignal,
  ): Promise<ModelInfo[]> {
    const models: ModelInfo[] = [];
    for await (const model of client(key).models.list(undefined, {
      ...(signal && { signal }),
    })) {
      models.push(modelInfo(model.id, model.max_input_tokens));
    }
    return models;
  }

  return {
    id: "anthropic",

    async validateKey(
      key: string,
      signal?: AbortSignal,
    ): Promise<KeyValidationResult> {
      // Listing models needs a valid key but costs no tokens.
      const result = await this.listModels(key, signal);
      return result.ok ? { ok: true } : result;
    },

    async listModels(
      key: string,
      signal?: AbortSignal,
    ): Promise<ModelListResult> {
      const idle = createIdleTimeout(KEY_VALIDATION_TIMEOUT_MS, signal);
      try {
        const models = await listModelIds(key, idle.signal);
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

const HTTP_PAYLOAD_TOO_LARGE = 413;

function codeForApiError(
  error: Error,
  status: number | undefined,
): AIErrorCode {
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return "invalid_key";
  }
  if (error instanceof Anthropic.NotFoundError) return "model_unavailable";
  if (error instanceof Anthropic.RateLimitError || status === HTTP_OVERLOADED) {
    return "rate_limited";
  }
  if (
    status === HTTP_PAYLOAD_TOO_LARGE ||
    /prompt is too long/i.test(error.message)
  ) {
    return "input_too_long";
  }
  if (/credit balance|billing/i.test(error.message)) return "quota_exceeded";
  return "unknown";
}

function toProviderError(error: unknown, timedOut: boolean): unknown {
  if (error instanceof AIProviderError) return error;
  if (timedOut) return new AIProviderError("timeout", { cause: error });
  if (error instanceof Anthropic.APIUserAbortError || isAbortError(error)) {
    return error;
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new AIProviderError("timeout", { cause: error });
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AIProviderError("network", { cause: error });
  }
  if (error instanceof Anthropic.APIError) {
    // The SDK types status/headers loosely; narrow them before use.
    const rawStatus: unknown = error.status;
    const rawHeaders: unknown = error.headers;
    const status = typeof rawStatus === "number" ? rawStatus : undefined;
    const retryAfter =
      rawHeaders instanceof Headers ? rawHeaders.get("retry-after") : null;
    // The status is enough for diagnostics; the message may echo request details.
    const cause = new Error(`HTTP ${String(status)}`);
    const code = codeForApiError(error, status);
    const retryAfterMs =
      code === "rate_limited"
        ? parseRetryAfter(retryAfter, Date.now())
        : undefined;
    return retryAfterMs === undefined
      ? new AIProviderError(code, { cause })
      : new AIProviderError(code, { cause, retryAfterMs });
  }
  return new AIProviderError("unknown", { cause: error });
}
