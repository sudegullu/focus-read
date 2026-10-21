import { z } from "zod";
import { AI_ERROR_CODES } from "../ai/errors";
import { readingViewChunkSchema } from "../ai/schemas/readingViewChunk";
import { LOCALES } from "../i18n";

/** Name of the long-lived port between the side panel and the background service worker. */
export const READING_VIEW_PORT = "reading-view";

export const APP_ERROR_CODES = [
  ...AI_ERROR_CODES,
  "no_key",
  "no_content",
  "page_unsupported",
  "connection_lost",
] as const;

export const appErrorCodeSchema = z.enum(APP_ERROR_CODES);
export type AppErrorCode = z.infer<typeof appErrorCodeSchema>;

export const panelToBackgroundSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("generate"),
    tabId: z.number().int().nonnegative(),
    locale: z.enum(LOCALES),
  }),
]);
export type PanelToBackgroundMessage = z.infer<typeof panelToBackgroundSchema>;

export const backgroundToPanelSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("extracted"),
    title: z.string(),
    wordCount: z.number().int().nonnegative(),
    truncated: z.boolean(),
  }),
  z.object({ type: z.literal("chunk"), chunk: readingViewChunkSchema }),
  z.object({ type: z.literal("done") }),
  z.object({ type: z.literal("keepalive") }),
  z.object({
    type: z.literal("error"),
    code: appErrorCodeSchema,
    retryAfterMs: z.number().nonnegative().optional(),
  }),
]);
export type BackgroundToPanelMessage = z.infer<typeof backgroundToPanelSchema>;

/** Result returned by the content script; validated in the background before use. */
export const extractionResultSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    article: z.object({
      title: z.string(),
      text: z.string(),
      wordCount: z.number().int().nonnegative(),
      lang: z.string().optional(),
    }),
  }),
  z.object({ status: z.literal("no_content") }),
]);
