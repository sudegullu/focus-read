/** Maximum characters of extracted page text sent to an AI provider. Longer input is truncated. */
export const MAX_INPUT_CHARS = 48_000;

/** Abort an AI request if no stream data arrives for this long. */
export const AI_IDLE_TIMEOUT_MS = 30_000;

/** Timeout for API key validation requests. */
export const KEY_VALIDATION_TIMEOUT_MS = 15_000;

/** Average adult silent reading speed used for reading-time estimates. */
export const READING_WORDS_PER_MINUTE = 230;
