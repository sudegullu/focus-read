export const AI_ERROR_CODES = [
  "invalid_key",
  "rate_limited",
  "quota_exceeded",
  "input_too_long",
  "model_unavailable",
  "invalid_output",
  "refused",
  "timeout",
  "network",
  "unknown",
] as const;

export type AIErrorCode = (typeof AI_ERROR_CODES)[number];

export class AIProviderError extends Error {
  readonly code: AIErrorCode;
  readonly retryAfterMs: number | undefined;

  constructor(
    code: AIErrorCode,
    options: { retryAfterMs?: number; cause?: unknown } = {},
  ) {
    super(code, { cause: options.cause });
    this.name = "AIProviderError";
    this.code = code;
    this.retryAfterMs = options.retryAfterMs;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

/** Converts a provider error into the `{ ok: false }` shape used by key checks and model lists. */
export function toFailure(error: AIProviderError): {
  ok: false;
  code: AIErrorCode;
  retryAfterMs?: number;
} {
  return error.retryAfterMs === undefined
    ? { ok: false, code: error.code }
    : { ok: false, code: error.code, retryAfterMs: error.retryAfterMs };
}
