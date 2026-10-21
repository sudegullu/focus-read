import {
  type AppErrorCode,
  type BackgroundToPanelMessage,
  backgroundToPanelSchema,
  type PanelToBackgroundMessage,
  READING_VIEW_PORT,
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

export type AiState =
  | { status: "streaming" | "done"; tldr: string[]; sections: SectionChunk[] }
  | { status: "error"; code: AppErrorCode; retryAfterMs?: number };

/**
 * Before extraction finishes, an error is about the page. Afterwards the article stays
 * on screen and errors only concern the AI summary.
 */
export type ReadingViewState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; code: AppErrorCode; retryAfterMs?: number }
  | { status: "ready"; article: Article; ai: AiState };

type Action =
  | { type: "start" }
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
      return { status: "loading" };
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
        article: {
          title: message.title,
          wordCount: message.wordCount,
          truncated: message.truncated,
          text: message.text,
          lang: message.lang,
        },
        ai: { status: "streaming", tldr: [], sections: [] },
      };
    case "chunk": {
      if (state.status !== "ready" || state.ai.status !== "streaming") {
        return state;
      }
      const { chunk } = message;
      const ai =
        chunk.type === "tldr"
          ? { ...state.ai, tldr: [...state.ai.tldr, chunk.text] }
          : { ...state.ai, sections: [...state.ai.sections, chunk] };
      return { ...state, ai };
    }
    case "keepalive":
      return state;
    case "done":
      return state.status === "ready" && state.ai.status === "streaming"
        ? { ...state, ai: { ...state.ai, status: "done" } }
        : state;
    case "error":
      return state.status === "ready"
        ? { ...state, ai: errorState(message.code, message.retryAfterMs) }
        : errorState(message.code, message.retryAfterMs);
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

  const generate = useCallback(async () => {
    closePort();
    dispatch({ type: "start" });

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
    };
    port.postMessage(request);
  }, [closePort, locale]);

  return { state, generate };
}
