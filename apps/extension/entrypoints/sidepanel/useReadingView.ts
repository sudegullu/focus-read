import {
  type AppErrorCode,
  type BackgroundToPanelMessage,
  backgroundToPanelSchema,
  type PanelToBackgroundMessage,
  READING_VIEW_PORT,
} from "@focusread/core";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { browser, type Browser } from "wxt/browser";
import { getActiveTabId } from "@/lib/browserApi";

export interface ReadingViewContent {
  title: string;
  wordCount: number;
  truncated: boolean;
  tldr: string[];
}

export type ReadingViewState =
  | { status: "idle" }
  | { status: "loading" }
  | ({ status: "streaming" | "done" } & ReadingViewContent)
  | { status: "error"; code: AppErrorCode; retryAfterMs?: number };

type Action =
  | { type: "start" }
  | { type: "disconnected" }
  | { type: "message"; message: BackgroundToPanelMessage };

function reducer(state: ReadingViewState, action: Action): ReadingViewState {
  switch (action.type) {
    case "start":
      return { status: "loading" };
    case "disconnected":
      return state.status === "loading" || state.status === "streaming"
        ? { status: "error", code: "connection_lost" }
        : state;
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
        status: "streaming",
        title: message.title,
        wordCount: message.wordCount,
        truncated: message.truncated,
        tldr: [],
      };
    case "chunk":
      if (state.status !== "streaming") return state;
      return { ...state, tldr: [...state.tldr, message.chunk.text] };
    case "keepalive":
      return state;
    case "done":
      return state.status === "streaming"
        ? { ...state, status: "done" }
        : state;
    case "error":
      return message.retryAfterMs === undefined
        ? { status: "error", code: message.code }
        : {
            status: "error",
            code: message.code,
            retryAfterMs: message.retryAfterMs,
          };
  }
}

/** Drives one reading view generation over a port to the background service worker. */
export function useReadingView() {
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

    const request: PanelToBackgroundMessage = { type: "generate", tabId };
    port.postMessage(request);
  }, [closePort]);

  return { state, generate };
}
