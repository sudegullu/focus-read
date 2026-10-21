import {
  type AppErrorCode,
  type articleSchema,
  type BackgroundToPanelMessage,
  backgroundToPanelSchema,
  type KeyTermChunk,
  type PanelToBackgroundMessage,
  READING_VIEW_PORT,
  type ReadingLevel,
  type SectionChunk,
} from "@focusread/core";
import { useLocale } from "@focusread/ui";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { browser, type Browser } from "wxt/browser";
import type { z } from "zod";
import { getActiveTabId } from "@/lib/browserApi";

export interface Article {
  title: string;
  wordCount: number;
  text: string;
  lang: string | undefined;
}

export interface AiSummary {
  tldr: string[];
  actionItems: string[];
  sections: SectionChunk[];
  keyTerms: KeyTermChunk[];
}

/** Where the summary came from, and what is needed to store ticks with it. */
export interface SavedInfo {
  /** Set when the summary was loaded from this device's saved summaries. */
  savedAt?: number | undefined;
  /** Set once the summary is saved; ticks are stored under this key. */
  cacheKey?: string | undefined;
  checkedActionItems: number[];
}

export type AiState =
  | ({ status: "streaming" | "done" } & AiSummary & SavedInfo)
  | { status: "error"; code: AppErrorCode; retryAfterMs?: number | undefined };

/**
 * One summarized part of the article: characters [start, end) of its text. Long articles
 * are summarized part by part with "continue summarizing".
 */
export interface AiPart {
  start: number;
  end: number;
  /** True until the background reports which text this part covers. */
  awaitingText: boolean;
  ai: AiState;
}

const STREAMING: AiState = {
  status: "streaming",
  tldr: [],
  actionItems: [],
  sections: [],
  keyTerms: [],
  checkedActionItems: [],
};

/**
 * Before extraction finishes, an error is about the page. Afterwards the article stays
 * on screen and errors only concern a summary part.
 */
export type ReadingViewState =
  | { status: "idle" }
  | { status: "loading"; readingLevel: ReadingLevel }
  | { status: "error"; code: AppErrorCode; retryAfterMs?: number | undefined }
  | {
      status: "ready";
      readingLevel: ReadingLevel;
      article: Article;
      parts: AiPart[];
    };

type Action =
  | { type: "start"; readingLevel: ReadingLevel; startChar: number }
  | { type: "disconnected" }
  | { type: "message"; message: BackgroundToPanelMessage };

function errorState(
  code: AppErrorCode,
  retryAfterMs: number | undefined,
): { status: "error"; code: AppErrorCode; retryAfterMs?: number | undefined } {
  return retryAfterMs === undefined
    ? { status: "error", code }
    : { status: "error", code, retryAfterMs };
}

/** Applies `update` to the last part's summary. */
function updateLastPart(
  state: Extract<ReadingViewState, { status: "ready" }>,
  update: (part: AiPart) => AiPart,
): ReadingViewState {
  const last = state.parts.at(-1);
  if (!last) return state;
  return { ...state, parts: [...state.parts.slice(0, -1), update(last)] };
}

/** Where the next part would start, when text remains after the last finished part. */
export function nextPartStart(state: ReadingViewState): number | undefined {
  if (state.status !== "ready") return undefined;
  const last = state.parts.at(-1);
  if (!last || last.ai.status !== "done") return undefined;
  return last.end < state.article.text.length ? last.end : undefined;
}

function reducer(state: ReadingViewState, action: Action): ReadingViewState {
  switch (action.type) {
    case "start": {
      if (action.startChar === 0 || state.status !== "ready") {
        return { status: "loading", readingLevel: action.readingLevel };
      }
      // Continuing: keep the article and earlier parts; a failed part is retried in place.
      const last = state.parts.at(-1);
      const retrying =
        last?.ai.status === "error" && last.start === action.startChar;
      const kept = retrying ? state.parts.slice(0, -1) : state.parts;
      return {
        ...state,
        parts: [
          ...kept,
          {
            start: action.startChar,
            end: action.startChar,
            awaitingText: true,
            ai: STREAMING,
          },
        ],
      };
    }
    case "disconnected":
      if (state.status === "loading") {
        return { status: "error", code: "connection_lost" };
      }
      if (state.status === "ready") {
        return updateLastPart(state, (part) =>
          part.ai.status === "streaming"
            ? { ...part, ai: { status: "error", code: "connection_lost" } }
            : part,
        );
      }
      return state;
    case "message":
      return applyMessage(state, action.message);
  }
}

function applyMessage(
  state: ReadingViewState,
  message: BackgroundToPanelMessage,
): ReadingViewState {
  if (message.type === "extracted") {
    const article: Article = {
      title: message.title,
      wordCount: message.wordCount,
      text: message.text,
      lang: message.lang,
    };
    const range = {
      start: message.sentStart,
      end: message.sentStart + message.sentChars,
      awaitingText: false,
    };
    if (state.status === "ready" && state.parts.at(-1)?.awaitingText) {
      return updateLastPart({ ...state, article }, (part) => ({
        ...part,
        ...range,
      }));
    }
    return {
      status: "ready",
      readingLevel:
        state.status === "loading" || state.status === "ready"
          ? state.readingLevel
          : "standard",
      article,
      parts: [{ ...range, ai: STREAMING }],
    };
  }

  if (message.type === "keepalive") return state;

  if (state.status !== "ready") {
    return message.type === "error"
      ? errorState(message.code, message.retryAfterMs)
      : state;
  }

  return updateLastPart(state, (part) => {
    const { ai } = part;
    switch (message.type) {
      case "chunk":
        return ai.status === "streaming"
          ? { ...part, ai: { ...ai, ...appendChunk(ai, message.chunk) } }
          : part;
      case "cached":
        return ai.status === "streaming"
          ? {
              ...part,
              ai: {
                ...ai,
                savedAt: message.savedAt,
                checkedActionItems: message.checkedActionItems,
              },
            }
          : part;
      case "done":
        return ai.status === "streaming"
          ? {
              ...part,
              ai: {
                ...ai,
                status: "done",
                ...(message.cacheKey === undefined
                  ? {}
                  : { cacheKey: message.cacheKey }),
              },
            }
          : part;
      case "error":
        return {
          ...part,
          awaitingText: false,
          ai: errorState(message.code, message.retryAfterMs),
        };
    }
  });
}

function appendChunk(
  summary: AiSummary,
  chunk: Extract<BackgroundToPanelMessage, { type: "chunk" }>["chunk"],
): Partial<AiSummary> {
  switch (chunk.type) {
    case "tldr":
      return { tldr: [...summary.tldr, chunk.text] };
    case "actionItem":
      return { actionItems: [...summary.actionItems, chunk.text] };
    case "section":
      return { sections: [...summary.sections, chunk] };
    case "keyTerm":
      return { keyTerms: [...summary.keyTerms, chunk] };
  }
}

export interface GenerateOptions {
  /** "Summarize again": skip any saved summary. */
  bypassCache?: boolean;
  /**
   * Follow-ups (continue, simpler, summarize again, retry) reuse the article already on
   * screen instead of re-reading the active tab, which may now be another page.
   */
  reuseArticle?: boolean;
  /** "Continue summarizing": start at this character of the article text. */
  startChar?: number;
}

/**
 * Where the article comes from: the active browser tab (side panel), or text the page
 * already holds (the reader page, which must never extract itself).
 */
export type ReadingSource =
  { kind: "tab" } | { kind: "text"; article: z.infer<typeof articleSchema> };

/** Drives reading view generations over a port to the background service worker. */
export function useReadingView({
  source = { kind: "tab" },
  initialState = { status: "idle" },
}: { source?: ReadingSource; initialState?: ReadingViewState } = {}) {
  const locale = useLocale();
  const [state, dispatch] = useReducer(reducer, initialState);
  const portRef = useRef<Browser.runtime.Port | undefined>(undefined);
  // A ref keeps `generate` stable while callers pass a fresh source object each render.
  const sourceRef = useRef(source);
  const stateRef = useRef(state);
  useEffect(() => {
    sourceRef.current = source;
    stateRef.current = state;
  });

  const closePort = useCallback(() => {
    portRef.current?.disconnect();
    portRef.current = undefined;
  }, []);

  useEffect(() => closePort, [closePort]);

  const generate = useCallback(
    async (
      readingLevel: ReadingLevel = "standard",
      {
        bypassCache = false,
        startChar = 0,
        reuseArticle = false,
      }: GenerateOptions = {},
    ) => {
      const shown = stateRef.current;
      closePort();
      dispatch({ type: "start", readingLevel, startChar });

      const generation = { locale, readingLevel, bypassCache, startChar };
      const current: ReadingSource =
        reuseArticle && shown.status === "ready"
          ? {
              kind: "text",
              article: {
                title: shown.article.title,
                text: shown.article.text,
                wordCount: shown.article.wordCount,
                ...(shown.article.lang === undefined
                  ? {}
                  : { lang: shown.article.lang }),
              },
            }
          : sourceRef.current;
      let request: PanelToBackgroundMessage;
      if (current.kind === "text") {
        request = {
          type: "generateFromText",
          article: current.article,
          ...generation,
        };
      } else {
        const tabId = await getActiveTabId();
        if (tabId === undefined) {
          dispatch({
            type: "message",
            message: { type: "error", code: "page_unsupported" },
          });
          return;
        }
        request = { type: "generate", tabId, ...generation };
      }

      const port = browser.runtime.connect({ name: READING_VIEW_PORT });
      portRef.current = port;

      port.onMessage.addListener((raw: unknown) => {
        const parsed = backgroundToPanelSchema.safeParse(raw);
        if (!parsed.success) return;
        dispatch({ type: "message", message: parsed.data });
        if (parsed.data.type === "done" || parsed.data.type === "error")
          closePort();
      });
      port.onDisconnect.addListener(() => {
        if (portRef.current !== port) return;
        portRef.current = undefined;
        dispatch({ type: "disconnected" });
      });

      port.postMessage(request);
    },
    [closePort, locale],
  );

  return { state, generate };
}
