import type { Locale } from "../i18n";
import type { AIErrorCode } from "./errors";
import type { ReadingViewChunk } from "./schemas/readingViewChunk";

export const PROVIDER_IDS = ["nvidia"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export type KeyValidationResult =
  | { ok: true }
  | { ok: false; code: AIErrorCode; retryAfterMs?: number | undefined };

export interface ReadingViewInput {
  title: string;
  text: string;
  lang: string | undefined;
  /** Language every generated text must be written in (the user's UI language). */
  outputLocale: Locale;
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
  generateReadingView(
    input: ReadingViewInput,
    options: GenerationOptions,
  ): AsyncIterable<ReadingViewChunk>;
}

export interface ProviderDeps {
  fetch: typeof fetch;
}
