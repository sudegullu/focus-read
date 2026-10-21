import { MAX_INPUT_CHARS } from "../constants";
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
}

export interface ReadingViewRequest {
  tabId: number;
  /** Language for all generated text. */
  locale: Locale;
  readingLevel: ReadingLevel;
}

/**
 * Extracts the page in `tabId` and sends its full text (the local reading view, no
 * network involved), then streams an AI summary when a key and model are available.
 * Never throws.
 */
export async function runReadingView(
  { tabId, locale, readingLevel }: ReadingViewRequest,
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
    const { text, truncated } = truncateText(
      article.text,
      deps.maxInputChars ?? MAX_INPUT_CHARS,
    );
    emit({
      type: "extracted",
      title: article.title,
      wordCount: article.wordCount,
      truncated,
      text: article.text,
      ...(article.lang === undefined ? {} : { lang: article.lang }),
    });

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
      },
      deps.model === undefined
        ? { apiKey, signal }
        : { apiKey, signal, model: deps.model },
    );
    for await (const chunk of chunks) emit({ type: "chunk", chunk });
    emit({ type: "done" });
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
