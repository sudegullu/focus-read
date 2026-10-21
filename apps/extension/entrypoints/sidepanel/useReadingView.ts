import {
  type AppErrorCode,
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
import { getActiveTabId } from "@/lib/browserApi";

export interface Article {
  title: string;
  wordCount: number;
  /** The AI only received the first part of the text. */
  truncated: boolean;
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
  savedAt?: number;
  /** Set once the summary is saved; ticks are stored under this key. */
  cacheKey?: string;
  checkedActionItems: number[];
}

export type AiState =
  | ({ status: "streaming" | "done" } & AiSummary & SavedInfo)
  | { status: "error"; code: AppErrorCode; retryAfterMs?: number };

const EMPTY_SUMMARY: AiSummary = {
  tldr: [],
  actionItems: [],
  sections: [],
  keyTerms: [],
};

/**
 * Before extraction finishes, an error is about the page. Afterwards the article stays
 * on screen and errors only concern the AI summary.
 */
export type ReadingViewState =
  | { status: "idle" }
  | { status: "loading"; readingLevel: ReadingLevel }
  | { status: "error"; code: AppErrorCode; retryAfterMs?: number }
  | {
      status: "ready";
      readingLevel: ReadingLevel;
      article: Article;
      ai: AiState;
    };

type Action =
  | { type: "start"; readingLevel: ReadingLevel }
  | { type: "disconnected" }
  | { type: "message"; message: BackgroundToPanelMessage };

function errorState(
  code: AppErrorCode,
  retryAfterMs: number | undefined,
): { status: "error"; code: AppErrorCode; retryAfterMs?: number } {
  return retryAfterMs === undefined
    ? { status: "error", code }
    : { status: "error", code, retryAfterMs };
}

function reducer(state: ReadingViewState, action: Action): ReadingViewState {
  switch (action.type) {
    case "start":
      return { status: "loading", readingLevel: action.readingLevel };
    case "disconnected":
      if (state.status === "loading") {
        return { status: "error", code: "connection_lost" };
      }
      if (state.status === "ready" && state.ai.status === "streaming") {
        return { ...state, ai: { status: "error", code: "connection_lost" } };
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
  switch (message.type) {
    case "extracted":
      return {
        status: "ready",
        readingLevel:
          state.status === "loading" || state.status === "ready"
            ? state.readingLevel
            : "standard",
        article: {
          title: message.title,
          wordCount: message.wordCount,
          truncated: message.truncated,
          text: message.text,
          lang: message.lang,
        },
        ai: { status: "streaming", ...EMPTY_SUMMARY, checkedActionItems: [] },
      };
    case "chunk": {
      if (state.status !== "ready" || state.ai.status !== "streaming") {
        return state;
      }
      return {
        ...state,
        ai: { ...state.ai, ...appendChunk(state.ai, message.chunk) },
      };
    }
    case "keepalive":
      return state;
    case "cached":
      return state.status === "ready" && state.ai.status === "streaming"
        ? {
            ...state,
            ai: {
              ...state.ai,
              savedAt: message.savedAt,
              checkedActionItems: message.checkedActionItems,
            },
          }
        : state;
    case "done":
      if (state.status !== "ready" || state.ai.status !== "streaming") {
        return state;
      }
      return {
        ...state,
        ai: {
          ...state.ai,
          status: "done",
          ...(message.cacheKey === undefined
            ? {}
            : { cacheKey: message.cacheKey }),
        },
      };
    case "error":
      return state.status === "ready"
        ? { ...state, ai: errorState(message.code, message.retryAfterMs) }
        : errorState(message.code, message.retryAfterMs);
  }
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

/** Drives one reading view generation over a port to the background service worker. */
export function useReadingView() {
  const locale = useLocale();
  const [state, dispatch] = useReducer(reducer, { status: "idle" });
  const portRef = useRef<Browser.runtime.Port | undefined>(undefined);

  const closePort = useCallback(() => {
    portRef.current?.disconnect();
    portRef.current = undefined;
  }, []);

  useEffect(() => closePort, [closePort]);

  const generate = useCallback(
    async (
      readingLevel: ReadingLevel = "standard",
      { bypassCache = false }: { bypassCache?: boolean } = {},
    ) => {
      closePort();
      dispatch({ type: "start", readingLevel });

      const tabId = await getActiveTabId();
      if (tabId === undefined) {
        dispatch({
          type: "message",
          message: { type: "error", code: "page_unsupported" },
        });
        return;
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

      const request: PanelToBackgroundMessage = {
        type: "generate",
        tabId,
        locale,
        readingLevel,
        bypassCache,
      };
      port.postMessage(request);
    },
    [closePort, locale],
  );

  return { state, generate };
}
