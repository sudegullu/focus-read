/**
 * Default characters of article text sent to the AI when no budget is given (smoke tests).
 * The extension sizes it per model and the user's "long articles" setting.
 */
export const MAX_INPUT_CHARS = 12_000;

/**
 * "Long articles" setting: characters of article text sent to the AI. Larger is slower;
 * on free tiers ~48k chars once left NVIDIA's queue silent for 90s+.
 */
export const INPUT_LENGTH_CHARS = {
  short: 12_000,
  medium: 30_000,
  long: 60_000,
  max: 120_000,
} as const;

/** Assumed context window (tokens) for models whose size is unknown. */
export const DEFAULT_CONTEXT_TOKENS = 32_768;

/** Cautious characters per token: Turkish and other languages use more tokens than English. */
export const CHARS_PER_TOKEN = 3;

/** Tokens kept free in the context window for the system prompt and instructions. */
export const PROMPT_OVERHEAD_TOKENS = 1_500;

/**
 * Tokens kept free in the context window for the answer (including any reasoning): room
 * for the longest planned summary.
 */
export const ANSWER_RESERVE_TOKENS = 16_384;

/** Never send less than this, even to small models. */
export const MIN_INPUT_CHARS = 4_000;

/** Characters per word, for rough word counts in labels. */
export const CHARS_PER_WORD = 6;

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
 * Answer token limit when no output plan applies (e.g. direct provider calls). Reading
 * views size the limit to the article; see `outputPlan`.
 */
export const DEFAULT_OUTPUT_TOKENS = 4_096;

/** Answer token limit for the longest planned summary; also reserved in the context. */
export const MAX_OUTPUT_TOKENS = 16_384;

/** Smallest answer token limit a plan uses. */
export const MIN_OUTPUT_TOKENS = 2_048;

/** Planned answer tokens: a base for TL;DR, actions and terms, plus this per section. */
export const OUTPUT_TOKENS_BASE = 1_500;
export const OUTPUT_TOKENS_PER_SECTION = 350;

/** Sampling temperature for reading view generation; low for consistent, factual output. */
export const GENERATION_TEMPERATURE = 0.2;

/** How many times to retry when the model output contains no usable TL;DR. */
export const MAX_INVALID_OUTPUT_RETRIES = 1;

/** Most key points any plan asks for per section; the output schema keeps at most this many. */
export const MAX_KEY_POINTS_PER_SECTION = 5;

/**
 * Summary size grows with the article: about one section per this many words sent, within
 * the range, plus a little slack over the target before extra sections are dropped.
 */
export const WORDS_PER_SECTION = { standard: 350, simple: 900 } as const;
export const SECTION_RANGE = {
  standard: { min: 3, max: 20 },
  simple: { min: 2, max: 8 },
} as const;
export const SECTION_SLACK = 2;

/** Articles at least this long (words sent) get the fuller TL;DR, action and term lists. */
export const LONG_ARTICLE_WORDS = 6_000;

/** Articles at least this long (words sent) get five key points per section. */
export const DETAILED_ARTICLE_WORDS = 4_000;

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

/**
 * Per-level counts that do not depend on section count. "simple" ("Explain more simply")
 * stays visibly shorter at every article length.
 */
export const OUTPUT_COUNTS = {
  standard: {
    regular: { tldr: 3, actionItem: 8, keyTerm: 6 },
    long: { tldr: 5, actionItem: 12, keyTerm: 10 },
    keyPoints: { regular: 4, detailed: MAX_KEY_POINTS_PER_SECTION },
    sentenceWords: 25,
  },
  simple: {
    regular: { tldr: 2, actionItem: 5, keyTerm: 4 },
    long: { tldr: 3, actionItem: 6, keyTerm: 5 },
    keyPoints: { regular: 2, detailed: 2 },
    sentenceWords: 10,
  },
} as const;

/** Saved summaries: at most this many, least recently used removed first. */
export const SUMMARY_CACHE_MAX_ENTRIES = 50;

/** Saved summaries: total size cap in characters (storage.local allows ~10 MB). */
export const SUMMARY_CACHE_MAX_CHARS = 1_000_000;

/** Saved summaries expire after this long. */
export const SUMMARY_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1_000;

/** "Ask this page": longest question accepted, after trimming. */
export const QA_MAX_QUESTION_CHARS = 500;

/** "Ask this page": most article characters sent to the AI per question. */
export const QA_MAX_CONTEXT_CHARS = 12_000;

/** Retrieval: target maximum size of one passage, in characters. */
export const RETRIEVAL_PASSAGE_CHARS = 1_000;

/** Retrieval: how many best-matching passages are picked per question. */
export const RETRIEVAL_TOP_K = 6;

/** Retrieval: tokens longer than this are cut to this many code points (a crude stem). */
export const RETRIEVAL_STEM_PREFIX = 5;

/** BM25 term-frequency saturation. */
export const BM25_K1 = 1.2;

/** BM25 document length normalization. */
export const BM25_B = 0.75;

/** "Ask this page": answer lines kept; extra lines from the model are ignored. */
export const QA_MAX_ANSWER_LINES = 5;

/** "Ask this page": passage ids kept per answer line. */
export const QA_MAX_SOURCES_PER_LINE = 3;

/** "Ask this page": answer token limit. */
export const QA_OUTPUT_TOKENS = 2_048;

/** "Ask this page": questions kept on screen per article. */
export const QA_HISTORY_MAX = 10;
