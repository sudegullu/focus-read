import {
  type AnswerLineChunk,
  type AppErrorCode,
  ASK_PAGE_PORT,
  type AskRequest,
  type AskResponse,
  askResponseSchema,
  type PassageRef,
  QA_HISTORY_MAX,
  QA_MAX_QUESTION_CHARS,
  type ReadingLevel,
} from "@focusread/core";
import { useLocale } from "@focusread/ui";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { browser, type Browser } from "wxt/browser";
import type { Article } from "@/entrypoints/sidepanel/useReadingView";

export type AnswerLine = Pick<AnswerLineChunk, "text" | "sources">;

export interface AskEntry {
  id: string;
  question: string;
  status: "streaming" | "done" | "stopped" | "error";
  /** Where each passage the answer may cite lies in the article text. */
  passages: PassageRef[];
  lines: AnswerLine[];
  notFound: boolean;
  code?: AppErrorCode | undefined;
  retryAfterMs?: number | undefined;
}

/** Entries belong to one article; they are dropped as soon as the article text differs. */
interface State {
  text: string;
  entries: AskEntry[];
}

type Action =
  | { type: "add"; text: string; entry: AskEntry }
  | { type: "message"; message: AskResponse }
  | { type: "stopped" }
  | { type: "disconnected" };

const INITIAL_STATE: State = { text: "", entries: [] };
const NO_ENTRIES: AskEntry[] = [];

/** At most one entry streams at a time; this applies `update` to it. */
function updateStreaming(
  entries: AskEntry[],
  update: (entry: AskEntry) => AskEntry,
): AskEntry[] {
  return entries.map((entry) =>
    entry.status === "streaming" ? update(entry) : entry,
  );
}

function stopEntry(entry: AskEntry): AskEntry {
  return { ...entry, status: "stopped" };
}

function applyMessage(entry: AskEntry, message: AskResponse): AskEntry {
  switch (message.type) {
    case "sources":
      return { ...entry, passages: message.passages };
    case "answerChunk":
      return message.chunk.type === "answer"
        ? {
            ...entry,
            lines: [
              ...entry.lines,
              { text: message.chunk.text, sources: message.chunk.sources },
            ],
          }
        : { ...entry, notFound: true };
    case "answerDone":
      return { ...entry, status: "done" };
    case "error":
      return {
        ...entry,
        status: "error",
        code: message.code,
        retryAfterMs: message.retryAfterMs,
      };
    case "keepalive":
      return entry;
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "add": {
      const { question } = action.entry;
      const current = state.text === action.text ? state.entries : NO_ENTRIES;
      // Asking again while an answer streams stops it; asking again after a failure
      // replaces the failed attempt instead of stacking a second copy.
      const kept = updateStreaming(current, stopEntry).filter(
        (entry) => !(entry.status === "error" && entry.question === question),
      );
      return {
        text: action.text,
        entries: [action.entry, ...kept].slice(0, QA_HISTORY_MAX),
      };
    }
    case "message":
      return {
        ...state,
        entries: updateStreaming(state.entries, (entry) =>
          applyMessage(entry, action.message),
        ),
      };
    case "stopped":
      return { ...state, entries: updateStreaming(state.entries, stopEntry) };
    case "disconnected":
      return {
        ...state,
        entries: updateStreaming(state.entries, (entry) => ({
          ...entry,
          status: "error",
          code: "connection_lost",
        })),
      };
  }
}

/**
 * Questions about the article on screen, answered over a port to the background service
 * worker. Newest entry first. Each question is independent: nothing is sent but the
 * question and the article text.
 */
export function useAsk(article: Article, readingLevel: ReadingLevel) {
  const locale = useLocale();
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  const portRef = useRef<Browser.runtime.Port | undefined>(undefined);
  const nextIdRef = useRef(0);

  const entries = state.text === article.text ? state.entries : NO_ENTRIES;
  const streaming = entries.some((entry) => entry.status === "streaming");

  /** Disconnecting makes the background cancel the request; no `onDisconnect` fires here. */
  const closePort = useCallback(() => {
    const port = portRef.current;
    portRef.current = undefined;
    port?.disconnect();
  }, []);

  // Cancels an answer in flight when the article changes and when the view goes away.
  // Marking it stopped keeps it from streaming forever if that article comes back.
  useEffect(
    () => () => {
      closePort();
      dispatch({ type: "stopped" });
    },
    [article.text, closePort],
  );

  const connect = useCallback((): Browser.runtime.Port => {
    const existing = portRef.current;
    if (existing) return existing;
    const port = browser.runtime.connect({ name: ASK_PAGE_PORT });
    port.onMessage.addListener((raw: unknown) => {
      // A port that was replaced or closed may still deliver messages in flight.
      if (portRef.current !== port) return;
      const parsed = askResponseSchema.safeParse(raw);
      if (!parsed.success || parsed.data.type === "keepalive") return;
      dispatch({ type: "message", message: parsed.data });
    });
    port.onDisconnect.addListener(() => {
      if (portRef.current !== port) return;
      portRef.current = undefined;
      dispatch({ type: "disconnected" });
    });
    portRef.current = port;
    return port;
  }, []);

  const ask = useCallback(
    (raw: string) => {
      const question = raw.trim();
      if (question === "" || question.length > QA_MAX_QUESTION_CHARS) return;

      // A fresh port per question while one is streaming: the old answer is cancelled and
      // none of its late messages can land on the new entry.
      if (streaming) closePort();

      nextIdRef.current += 1;
      dispatch({
        type: "add",
        text: article.text,
        entry: {
          id: String(nextIdRef.current),
          question,
          status: "streaming",
          passages: [],
          lines: [],
          notFound: false,
        },
      });

      const request: AskRequest = {
        type: "ask",
        question,
        article: {
          title: article.title,
          text: article.text,
          wordCount: article.wordCount,
          ...(article.lang === undefined ? {} : { lang: article.lang }),
        },
        locale,
        readingLevel,
      };
      try {
        connect().postMessage(request);
      } catch {
        closePort();
        dispatch({ type: "disconnected" });
      }
    },
    [article, closePort, connect, locale, readingLevel, streaming],
  );

  const stop = useCallback(() => {
    closePort();
    dispatch({ type: "stopped" });
  }, [closePort]);

  return { entries, ask, stop, streaming };
}
