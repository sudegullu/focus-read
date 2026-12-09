import { z } from "zod";
import {
  AI_FIRST_RESPONSE_TIMEOUT_MS,
  AI_IDLE_TIMEOUT_MS,
  ERROR_BODY_MAX_CHARS,
  GENERATION_TEMPERATURE,
  KEY_VALIDATION_TIMEOUT_MS,
  DEFAULT_OUTPUT_TOKENS,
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
import { parseSSE } from "../stream/sse";
import { createIdleTimeout, readTextStream } from "../stream/textStream";
import type {
  AIProvider,
  ChatMessage,
  GenerationOptions,
  KeyValidationResult,
  ModelListResult,
  ProviderDeps,
  ProviderId,
} from "../types";

export interface OpenAICompatibleConfig {
  id: ProviderId;
  baseUrl: string;
  /** Used when the user picked no model. Without one, a model must be chosen in settings. */
  defaultModel?: string;
  /** Provider-specific request fields merged into every chat completion request. */
  extraBody?: Record<string, unknown>;
  /**
   * Fields sent when the chosen model accepts them. If the provider rejects the request
   * with a 400, it is retried once without them (e.g. switching reasoning off, which
   * some models reject).
   */
  optionalBody?: Record<string, unknown>;
  /**
   * How to check a key. "models" (default) lists models: free, but only meaningful when
   * the list requires auth. "completion" sends a 1-token request to `defaultModel`.
   * `{ getPath }` calls an authenticated GET endpoint (e.g. key info) that costs nothing.
   */
  validateWith?: "models" | "completion" | { getPath: string };
  /** Newer OpenAI models reject `max_tokens` and expect `max_completion_tokens`. */
  tokenLimitField?: "max_tokens" | "max_completion_tokens";
  /** Reasoning models reject custom sampling; set false to omit `temperature`. */
  sendTemperature?: boolean;
  /** Keeps only chat-capable models when the provider's list mixes in other kinds. */
  isChatModel?: (id: string) => boolean;
}

const STREAM_DONE = "[DONE]";
const HTTP_BAD_REQUEST = 400;

const streamEventSchema = z.object({
  choices: z
    .array(
      z.object({
        delta: z.object({ content: z.string().nullish() }).nullish(),
      }),
    )
    .nullish(),
  error: z.object({ message: z.string().nullish() }).nullish(),
});

const modelListSchema = z.object({
  data: z.array(
    z.object({
      id: z.string().min(1),
      // OpenRouter reports context_length, Groq context_window; OpenAI neither.
      context_length: z.number().nullish(),
      context_window: z.number().nullish(),
    }),
  ),
});

/** Base adapter for providers that implement the OpenAI Chat Completions API. */
export function createOpenAICompatibleProvider(
  config: OpenAICompatibleConfig,
  deps: ProviderDeps,
): AIProvider {
  async function post(
    path: string,
    body: Record<string, unknown>,
    apiKey: string,
    signal: AbortSignal,
  ): Promise<Response> {
    const response = await send(path, body, apiKey, signal);
    if (!response.ok) throw await errorFromResponse(response);
    return response;
  }

  /** POSTs and returns the response as-is, without turning errors into exceptions. */
  function send(
    path: string,
    body: Record<string, unknown>,
    apiKey: string,
    signal: AbortSignal,
  ): Promise<Response> {
    return deps.fetch(`${config.baseUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
    });
  }

  /** Sends with `optionalBody`; on a 400, retries once without it. */
  async function postChat(
    body: Record<string, unknown>,
    apiKey: string,
    signal: AbortSignal,
  ): Promise<Response> {
    if (config.optionalBody) {
      const response = await send(
        "/chat/completions",
        { ...config.optionalBody, ...body },
        apiKey,
        signal,
      );
      if (response.status !== HTTP_BAD_REQUEST) {
        if (!response.ok) throw await errorFromResponse(response);
        return response;
      }
      await response.body?.cancel();
    }
    return post("/chat/completions", body, apiKey, signal);
  }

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
      const model = options.model ?? config.defaultModel;
      if (model === undefined) throw new AIProviderError("model_unavailable");
      const response = await postChat(
        {
          ...config.extraBody,
          model,
          messages,
          stream: true,
          ...(config.sendTemperature !== false && {
            temperature: GENERATION_TEMPERATURE,
          }),
          [config.tokenLimitField ?? "max_tokens"]:
            options.maxOutputTokens ?? DEFAULT_OUTPUT_TOKENS,
        },
        options.apiKey,
        idle.signal,
      );
      if (!response.body) throw new AIProviderError("unknown");

      for await (const event of parseSSE(
        readTextStream(response.body, idle.touch),
      )) {
        if (event.data === STREAM_DONE) return;
        const delta = parseStreamEvent(event.data);
        if (delta) yield delta;
      }
    } catch (error) {
      throw toProviderError(error, idle.timedOut);
    } finally {
      idle.dispose();
    }
  }

  async function validateWithGet(
    key: string,
    path: string,
    signal?: AbortSignal,
  ): Promise<KeyValidationResult> {
    const idle = createIdleTimeout(KEY_VALIDATION_TIMEOUT_MS, signal);
    try {
      const response = await deps.fetch(`${config.baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${key}` },
        signal: idle.signal,
      });
      if (!response.ok) throw await errorFromResponse(response);
      await response.body?.cancel();
      return { ok: true };
    } catch (error) {
      const providerError = toProviderError(error, idle.timedOut);
      if (!(providerError instanceof AIProviderError)) throw providerError;
      return toFailure(providerError);
    } finally {
      idle.dispose();
    }
  }

  async function validateWithCompletion(
    key: string,
    model: string,
    signal?: AbortSignal,
  ): Promise<KeyValidationResult> {
    const idle = createIdleTimeout(KEY_VALIDATION_TIMEOUT_MS, signal);
    try {
      const response = await post(
        "/chat/completions",
        {
          model,
          messages: [{ role: "user", content: "ping" }],
          [config.tokenLimitField ?? "max_tokens"]: 1,
          stream: false,
        },
        key,
        idle.signal,
      );
      await response.body?.cancel();
      return { ok: true };
    } catch (error) {
      const providerError = toProviderError(error, idle.timedOut);
      if (!(providerError instanceof AIProviderError)) throw providerError;
      return toFailure(providerError);
    } finally {
      idle.dispose();
    }
  }

  return {
    id: config.id,

    async validateKey(
      key: string,
      signal?: AbortSignal,
    ): Promise<KeyValidationResult> {
      const method = config.validateWith ?? "models";
      if (method === "completion" && config.defaultModel) {
        return validateWithCompletion(key, config.defaultModel, signal);
      }
      if (typeof method === "object") {
        return validateWithGet(key, method.getPath, signal);
      }
      const result = await this.listModels(key, signal);
      return result.ok ? { ok: true } : result;
    },

    async listModels(
      key: string,
      signal?: AbortSignal,
    ): Promise<ModelListResult> {
      const idle = createIdleTimeout(KEY_VALIDATION_TIMEOUT_MS, signal);
      try {
        const response = await deps.fetch(`${config.baseUrl}/models`, {
          headers: { Authorization: `Bearer ${key}` },
          signal: idle.signal,
        });
        if (!response.ok) throw await errorFromResponse(response);
        const parsed = modelListSchema.safeParse(await response.json());
        if (!parsed.success) throw new AIProviderError("unknown");
        const models = parsed.data.data
          .filter((model) => config.isChatModel?.(model.id) ?? true)
          .map((model) =>
            modelInfo(model.id, model.context_length ?? model.context_window),
          );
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

function parseStreamEvent(data: string): string | undefined {
  let json: unknown;
  try {
    json = JSON.parse(data);
  } catch {
    return undefined;
  }
  const parsed = streamEventSchema.safeParse(json);
  if (!parsed.success) return undefined;
  if (parsed.data.error) {
    throw new AIProviderError(
      classifyErrorMessage(parsed.data.error.message ?? "") ?? "unknown",
    );
  }
  return parsed.data.choices?.[0]?.delta?.content ?? undefined;
}

async function errorFromResponse(response: Response): Promise<AIProviderError> {
  const body = (await response.text().catch(() => "")).slice(
    0,
    ERROR_BODY_MAX_CHARS,
  );
  // The status is enough for diagnostics; the body may echo request content.
  const cause = new Error(`HTTP ${response.status}`);
  const code = errorCodeForStatus(response.status, classifyErrorMessage(body));
  if (code !== "rate_limited") return new AIProviderError(code, { cause });

  const retryAfterMs = parseRetryAfter(
    response.headers.get("retry-after"),
    Date.now(),
  );
  return retryAfterMs === undefined
    ? new AIProviderError(code, { cause })
    : new AIProviderError(code, { cause, retryAfterMs });
}

function errorCodeForStatus(
  status: number,
  fromMessage: AIErrorCode | undefined,
): AIErrorCode {
  switch (status) {
    case 401:
    case 403:
      return "invalid_key";
    case 402:
      return "quota_exceeded";
    case 404:
    case 410:
      return "model_unavailable";
    case 413:
      return "input_too_long";
    case 503:
      // Overloaded / high demand: temporary, like a rate limit.
      return "rate_limited";
    case 429:
      return fromMessage === "quota_exceeded"
        ? "quota_exceeded"
        : "rate_limited";
    default:
      return fromMessage ?? "unknown";
  }
}

function classifyErrorMessage(message: string): AIErrorCode | undefined {
  if (
    /context length|maximum context|too many tokens|too long/i.test(message)
  ) {
    return "input_too_long";
  }
  if (/quota|credit|insufficient/i.test(message)) return "quota_exceeded";
  if (/rate limit/i.test(message)) return "rate_limited";
  return undefined;
}

function toProviderError(error: unknown, timedOut: boolean): unknown {
  if (error instanceof AIProviderError) return error;
  if (timedOut) return new AIProviderError("timeout", { cause: error });
  if (isAbortError(error)) return error;
  if (error instanceof TypeError)
    return new AIProviderError("network", { cause: error });
  return new AIProviderError("unknown", { cause: error });
}
