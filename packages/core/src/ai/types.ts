import type { Locale } from "../i18n";
import type { AIErrorCode } from "./errors";
import type { ReadingViewChunk } from "./schemas/readingViewChunk";

export const PROVIDER_IDS = [
  "nvidia",
  "groq",
  "gemini",
  "openrouter",
  "anthropic",
  "openai",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export type KeyValidationResult = { ok: true } | ProviderFailure;

export type ProviderFailure = {
  ok: false;
  code: AIErrorCode;
  retryAfterMs?: number | undefined;
};

export type ModelListResult = { ok: true; models: string[] } | ProviderFailure;

export const READING_LEVELS = ["standard", "simple"] as const;
/** "simple" asks for plainer words and shorter sentences ("Explain more simply"). */
export type ReadingLevel = (typeof READING_LEVELS)[number];

export interface ReadingViewInput {
  title: string;
  text: string;
  lang: string | undefined;
  /** Language every generated text must be written in (the user's UI language). */
  outputLocale: Locale;
  readingLevel: ReadingLevel;
}

export interface GenerationOptions {
  apiKey: string;
  signal?: AbortSignal;
  model?: string;
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export interface AIProvider {
  readonly id: ProviderId;
  validateKey(key: string, signal?: AbortSignal): Promise<KeyValidationResult>;
  /** Models this key can use, from the provider's own model list. */
  listModels(key: string, signal?: AbortSignal): Promise<ModelListResult>;
  generateReadingView(
    input: ReadingViewInput,
    options: GenerationOptions,
  ): AsyncIterable<ReadingViewChunk>;
}

export interface ProviderDeps {
  fetch: typeof fetch;
}
