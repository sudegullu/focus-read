import { z } from "zod";
import { QA_MAX_QUESTION_CHARS } from "../constants";
import { AI_ERROR_CODES } from "../ai/errors";
import { answerChunkSchema } from "../ai/schemas/answerChunk";
import { readingViewChunkSchema } from "../ai/schemas/readingViewChunk";
import { PROVIDER_IDS, READING_LEVELS } from "../ai/types";
import { LOCALES } from "../i18n";

/** Name of the long-lived port between the side panel and the background service worker. */
export const READING_VIEW_PORT = "reading-view";

export const APP_ERROR_CODES = [
  ...AI_ERROR_CODES,
  "no_key",
  "no_model",
  "no_content",
  "extension_page",
  "page_unsupported",
  "connection_lost",
] as const;

export const appErrorCodeSchema = z.enum(APP_ERROR_CODES);
export type AppErrorCode = z.infer<typeof appErrorCodeSchema>;

export const articleSchema = z.object({
  title: z.string(),
  text: z.string(),
  wordCount: z.number().int().nonnegative(),
  lang: z.string().optional(),
});

const generationFields = {
  locale: z.enum(LOCALES),
  readingLevel: z.enum(READING_LEVELS).default("standard"),
  bypassCache: z.boolean().default(false),
  /** "Continue summarizing": start at this character of the article text. */
  startChar: z.number().int().nonnegative().default(0),
};

export const panelToBackgroundSchema = z.discriminatedUnion("type", [
  /** Extract the article from a browser tab, then summarize it. */
  z.object({
    type: z.literal("generate"),
    tabId: z.number().int().nonnegative(),
    ...generationFields,
  }),
  /** Summarize article text the page already has (the separate reader page). */
  z.object({
    type: z.literal("generateFromText"),
    article: articleSchema,
    ...generationFields,
  }),
]);
export type PanelToBackgroundMessage = z.infer<typeof panelToBackgroundSchema>;

export const backgroundToPanelSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("extracted"),
    title: z.string(),
    wordCount: z.number().int().nonnegative(),
    /** Whether text remains after the part sent to the AI. */
    truncated: z.boolean(),
    /** Where in `text` the part sent to the AI starts, and how long it is. */
    sentStart: z.number().int().nonnegative(),
    sentChars: z.number().int().nonnegative(),
    /** Full article text for the local reading view (never truncated). */
    text: z.string(),
    lang: z.string().optional(),
  }),
  z.object({ type: z.literal("chunk"), chunk: readingViewChunkSchema }),
  /** The summary that follows comes from this device's saved summaries. */
  z.object({
    type: z.literal("cached"),
    savedAt: z.number(),
    checkedActionItems: z.array(z.number().int().nonnegative()),
  }),
  /** `cacheKey` is set when the summary is saved, so ticks can be stored with it. */
  z.object({ type: z.literal("done"), cacheKey: z.string().optional() }),
  z.object({ type: z.literal("keepalive") }),
  z.object({
    type: z.literal("error"),
    code: appErrorCodeSchema,
    retryAfterMs: z.number().nonnegative().optional(),
  }),
]);
export type BackgroundToPanelMessage = z.infer<typeof backgroundToPanelSchema>;

/** One-shot requests from extension pages (options) to the background. */
export const runtimeRequestSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("validateKey"),
    providerId: z.enum(PROVIDER_IDS),
    key: z.string().trim().min(1),
  }),
  z.object({
    type: z.literal("setActionItemChecked"),
    cacheKey: z.string().min(1),
    index: z.number().int().nonnegative(),
    checked: z.boolean(),
  }),
  z.object({ type: z.literal("summaryCacheStats") }),
  z.object({ type: z.literal("clearSummaryCache") }),
  /** Lists models using the key already stored for the provider. */
  z.object({
    type: z.literal("listModels"),
    providerId: z.enum(PROVIDER_IDS),
  }),
]);
export type RuntimeRequest = z.infer<typeof runtimeRequestSchema>;

const providerFailureSchema = z.object({
  ok: z.literal(false),
  code: z.enum(AI_ERROR_CODES),
  retryAfterMs: z.number().nonnegative().optional(),
});

export const keyValidationResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }),
  providerFailureSchema,
]);

export const modelListResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    models: z.array(
      z.object({
        id: z.string(),
        contextTokens: z.number().int().positive().optional(),
      }),
    ),
  }),
  providerFailureSchema,
]);

/** Result returned by the content script; validated in the background before use. */
export const extractionResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), article: articleSchema }),
  z.object({ status: z.literal("no_content") }),
  /** An extension's own page, such as FocusRead's reader page: never summarized. */
  z.object({ status: z.literal("extension_page") }),
]);

export const summaryCacheStatsSchema = z.object({
  count: z.number().int().nonnegative(),
});
export type SummaryCacheStats = z.infer<typeof summaryCacheStatsSchema>;

/**
 * Name of the long-lived port for "Ask this page" questions. Separate from the reading-view
 * port, which aborts its in-flight request on every new message: a question must not cancel
 * a summary.
 */
export const ASK_PAGE_PORT = "ask-page";

/** Ask a question about article text the page already has. */
export const askRequestSchema = z.object({
  type: z.literal("ask"),
  question: z.string().trim().min(1).max(QA_MAX_QUESTION_CHARS),
  article: articleSchema,
  locale: z.enum(LOCALES),
  readingLevel: z.enum(READING_LEVELS).default("standard"),
});
export type AskRequest = z.infer<typeof askRequestSchema>;

/** A passage of `article.text` sent to the AI: `end` is exclusive. */
export const passageRefSchema = z.object({
  id: z.number().int().positive(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});
export type PassageRef = z.infer<typeof passageRefSchema>;

export const askResponseSchema = z.discriminatedUnion("type", [
  /** The passages chosen for the question, sent before the answer streams. */
  z.object({ type: z.literal("sources"), passages: z.array(passageRefSchema) }),
  z.object({ type: z.literal("answerChunk"), chunk: answerChunkSchema }),
  z.object({ type: z.literal("answerDone") }),
  z.object({ type: z.literal("keepalive") }),
  z.object({
    type: z.literal("error"),
    code: appErrorCodeSchema,
    retryAfterMs: z.number().nonnegative().optional(),
  }),
]);
export type AskResponse = z.infer<typeof askResponseSchema>;
