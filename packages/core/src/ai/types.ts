import type { AIErrorCode } from "./errors";
import type { ReadingViewChunk } from "./schemas/readingViewChunk";

export type ProviderId = "nvidia";

export type KeyValidationResult =
  { ok: true } | { ok: false; code: AIErrorCode; retryAfterMs?: number };

export interface ReadingViewInput {
  title: string;
  text: string;
  lang: string | undefined;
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
