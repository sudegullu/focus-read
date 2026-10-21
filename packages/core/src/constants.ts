/**
 * Maximum characters of extracted page text sent to an AI provider. Longer input is truncated.
 * Sized for free tiers: ~48k chars left NVIDIA's free queue silent for 90s+; 12k answers in ~20s.
 */
export const MAX_INPUT_CHARS = 12_000;

/** When truncating, look for a paragraph/sentence boundary within this fraction of the limit. */
export const TRUNCATE_BOUNDARY_WINDOW = 0.2;

/** Pages whose extracted text is shorter than this are treated as "no readable content". */
export const MIN_ARTICLE_CHARS = 500;

/**
 * Abort an AI request if the first stream data takes longer than this. Generous because
 * free tiers queue requests and long articles take a while before the first token.
 */
export const AI_FIRST_RESPONSE_TIMEOUT_MS = 90_000;

/** Once streaming has started, abort if no further data arrives for this long. */
export const AI_IDLE_TIMEOUT_MS = 30_000;

/**
 * How often the background pings the side panel during a generation. Chrome stops an idle
 * extension service worker after ~30s, and waiting on fetch does not count as activity.
 */
export const SERVICE_WORKER_KEEPALIVE_MS = 20_000;

/** Timeout for API key validation requests. */
export const KEY_VALIDATION_TIMEOUT_MS = 15_000;

/**
 * Upper bound on tokens the model may generate for one reading view. A full reading view
 * (TL;DR + sections) used well under this with reasoning off; the cap stops runaway output.
 */
export const MAX_OUTPUT_TOKENS = 4_096;

/** Sampling temperature for reading view generation; low for consistent, factual output. */
export const GENERATION_TEMPERATURE = 0.2;

/** How many times to retry when the model output contains no usable TL;DR. */
export const MAX_INVALID_OUTPUT_RETRIES = 1;

/** Maximum TL;DR bullets shown, even if the model returns more. */
export const MAX_TLDR_ITEMS = 3;

/** Maximum sections shown, even if the model returns more. */
export const MAX_SECTIONS = 10;

/** Maximum action items shown, even if the model returns more. */
export const MAX_ACTION_ITEMS = 8;

/** Maximum key terms shown, even if the model returns more. */
export const MAX_KEY_TERMS = 6;

/** Maximum key points kept per section. */
export const MAX_KEY_POINTS_PER_SECTION = 4;

/** Maximum characters accepted for a single text field in model output. */
export const MAX_CHUNK_TEXT_CHARS = 600;

/** Maximum characters read from a provider error response body. */
export const ERROR_BODY_MAX_CHARS = 2_000;

/** Average adult silent reading speed used for reading-time estimates. */
export const READING_WORDS_PER_MINUTE = 230;

/** Paragraphs longer than this are split into smaller chunks at sentence boundaries. */
export const CHUNK_MAX_CHARS = 280;

/** Focus emphasis bolds this share of each word's letters (rounded up). */
export const FOCUS_EMPHASIS_RATIO = 0.4;

/** Words up to this many letters get only their first letter bolded. */
export const FOCUS_EMPHASIS_SHORT_WORD = 3;

/** Allowed ranges and defaults for reading preferences. */
export const READING_LIMITS = {
  fontSizePx: { min: 14, max: 32, default: 18 },
  lineHeight: { min: 1.3, max: 2.4, default: 1.7 },
  letterSpacingEm: { min: 0, max: 0.15, default: 0 },
  maxLineWidthCh: { min: 40, max: 90, default: 65 },
} as const;

/** How dark the page gets outside the reading ruler or focus area (0–1). */
export const OVERLAY_DIM_OPACITY = 0.55;

/** Reading ruler height, in lines of the text under the pointer. */
export const RULER_HEIGHT_IN_LINES = 1.6;

/** Space kept bright around the focused block, in pixels. */
export const FOCUS_PADDING_PX = 8;

/** Line height used when the page's cannot be read. */
export const FALLBACK_LINE_HEIGHT_PX = 24;

/** Browsers render `line-height: normal` at roughly this multiple of the font size. */
export const NORMAL_LINE_HEIGHT_RATIO = 1.2;

export interface OutputLimits {
  tldr: number;
  actionItem: number;
  section: number;
  keyTerm: number;
  keyPointsPerSection: number;
  /** Longest sentence the prompt asks for, in words. */
  sentenceWords: number;
}

/**
 * Output size per reading level. "simple" ("Explain more simply") is visibly shorter;
 * the generator enforces the counts even when a model over-delivers.
 */
export const OUTPUT_LIMITS: Record<"standard" | "simple", OutputLimits> = {
  standard: {
    tldr: MAX_TLDR_ITEMS,
    actionItem: MAX_ACTION_ITEMS,
    section: MAX_SECTIONS,
    keyTerm: MAX_KEY_TERMS,
    keyPointsPerSection: MAX_KEY_POINTS_PER_SECTION,
    sentenceWords: 25,
  },
  simple: {
    tldr: 2,
    actionItem: 5,
    section: 4,
    keyTerm: 4,
    keyPointsPerSection: 2,
    sentenceWords: 10,
  },
};

/** Saved summaries: at most this many, least recently used removed first. */
export const SUMMARY_CACHE_MAX_ENTRIES = 50;

/** Saved summaries: total size cap in characters (storage.local allows ~10 MB). */
export const SUMMARY_CACHE_MAX_CHARS = 1_000_000;

/** Saved summaries expire after this long. */
export const SUMMARY_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1_000;
