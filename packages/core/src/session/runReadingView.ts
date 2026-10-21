import { MAX_INPUT_CHARS } from "../constants";
import { PROMPT_VERSION } from "../ai/prompts/v4";
import type { ReadingViewChunk } from "../ai/schemas/readingViewChunk";
import { type CachedSummary, summaryCacheKey } from "../cache/summaryCache";
import { AIProviderError, isAbortError } from "../ai/errors";
import type { AIProvider } from "../ai/types";
import type { ReadingLevel } from "../ai/types";
import type { Locale } from "../i18n";
import { truncateText } from "../extraction/truncate";
import {
  type BackgroundToPanelMessage,
  extractionResultSchema,
} from "../messaging/messages";

export interface ReadingViewSessionDeps {
  /** Runs extraction in the tab. Rejects if the page cannot be scripted. */
  extract(tabId: number): Promise<unknown>;
  getApiKey(): Promise<string | undefined>;
  provider: AIProvider;
  emit(message: BackgroundToPanelMessage): void;
  /** Optional diagnostics hook for failures. Receives errors only, never page content. */
  onError?(error: unknown): void;
  /** Overrides MAX_INPUT_CHARS, e.g. for smaller provider limits or diagnostics. */
  maxInputChars?: number;
  /** Model id; the provider default when omitted. */
  model?: string;
  /** True when the provider has no default model, so `model` must be set. */
  modelRequired?: boolean;
  /** Saved summaries on this device. Omitted when the user turned saving off. */
  cache?: SummaryStore;
  /** Provider and resolved model, part of the cache key. Omitted when no model is known. */
  cacheScope?: { providerId: string; model: string };
}

export interface SummaryStore {
  get(key: string): Promise<CachedSummary | undefined>;
  save(key: string, chunks: ReadingViewChunk[]): Promise<void>;
}

export interface ReadingViewRequest {
  tabId: number;
  /** Language for all generated text. */
  locale: Locale;
  readingLevel: ReadingLevel;
  /** "Summarize again": skip any saved summary and ask the AI. */
  bypassCache?: boolean;
  /** "Continue summarizing": start at this character of the article text. */
  startChar?: number;
}

/**
 * Extracts the page in `tabId` and sends its full text (the local reading view, no
 * network involved), then streams an AI summary when a key and model are available.
 * Never throws.
 */
export async function runReadingView(
  {
    tabId,
    locale,
    readingLevel,
    bypassCache = false,
    startChar = 0,
  }: ReadingViewRequest,
  deps: ReadingViewSessionDeps,
  signal: AbortSignal,
): Promise<void> {
  const emit = (message: BackgroundToPanelMessage) => {
    if (!signal.aborted) deps.emit(message);
  };

  try {
    let rawResult: unknown;
    try {
      rawResult = await deps.extract(tabId);
    } catch {
      emit({ type: "error", code: "page_unsupported" });
      return;
    }
    const result = extractionResultSchema.safeParse(rawResult);
    if (!result.success) {
      emit({ type: "error", code: "page_unsupported" });
      return;
    }
    if (result.data.status === "no_content") {
      emit({ type: "error", code: "no_content" });
      return;
    }

    const { article } = result.data;
    // Continuing starts where the previous part stopped, skipping the gap between parts.
    const rest = article.text.slice(Math.min(startChar, article.text.length));
    const sentStart =
      Math.min(startChar, article.text.length) +
      (rest.length - rest.trimStart().length);
    const { text, truncated } = truncateText(
      rest.trimStart(),
      deps.maxInputChars ?? MAX_INPUT_CHARS,
    );
    const PERCENT = 100;
    const continuation =
      sentStart > 0
        ? {
            continuation: {
              startPercent: Math.round(
                (sentStart / article.text.length) * PERCENT,
              ),
            },
          }
        : {};
    emit({
      type: "extracted",
      title: article.title,
      wordCount: article.wordCount,
      truncated,
      sentStart,
      sentChars: text.length,
      text: article.text,
      ...(article.lang === undefined ? {} : { lang: article.lang }),
    });

    const cacheKey =
      deps.cache && deps.cacheScope
        ? await summaryCacheKey({
            ...deps.cacheScope,
            promptVersion: PROMPT_VERSION,
            locale,
            readingLevel,
            inputText: text,
          })
        : undefined;

    // A saved summary needs no AI call (and no key).
    if (deps.cache && cacheKey && !bypassCache) {
      const saved = await deps.cache.get(cacheKey);
      if (saved) {
        emit({
          type: "cached",
          savedAt: saved.savedAt,
          checkedActionItems: saved.checkedActionItems,
        });
        for (const chunk of saved.chunks) emit({ type: "chunk", chunk });
        emit({ type: "done", cacheKey });
        return;
      }
    }

    // The local reading view is already shown; the AI summary is an addition.
    const apiKey = await deps.getApiKey();
    if (!apiKey) {
      emit({ type: "error", code: "no_key" });
      return;
    }
    if (deps.modelRequired && deps.model === undefined) {
      emit({ type: "error", code: "no_model" });
      return;
    }

    const chunks = deps.provider.generateReadingView(
      {
        title: article.title,
        text,
        lang: article.lang,
        outputLocale: locale,
        readingLevel,
        ...continuation,
      },
      deps.model === undefined
        ? { apiKey, signal }
        : { apiKey, signal, model: deps.model },
    );
    const received: ReadingViewChunk[] = [];
    for await (const chunk of chunks) {
      received.push(chunk);
      emit({ type: "chunk", chunk });
    }

    // Only complete summaries are saved; a failed save must not break the view.
    let savedKey: string | undefined;
    if (deps.cache && cacheKey && received.length > 0 && !signal.aborted) {
      try {
        await deps.cache.save(cacheKey, received);
        savedKey = cacheKey;
      } catch (error) {
        deps.onError?.(error);
      }
    }
    emit(
      savedKey === undefined
        ? { type: "done" }
        : { type: "done", cacheKey: savedKey },
    );
  } catch (error) {
    if (signal.aborted || isAbortError(error)) return;
    deps.onError?.(error);
    if (error instanceof AIProviderError) {
      emit(
        error.retryAfterMs === undefined
          ? { type: "error", code: error.code }
          : {
              type: "error",
              code: error.code,
              retryAfterMs: error.retryAfterMs,
            },
      );
      return;
    }
    emit({ type: "error", code: "unknown" });
  }
}
