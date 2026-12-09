import { AIProviderError, isAbortError } from "../ai/errors";
import type { AIProvider } from "../ai/types";
import {
  MAX_INPUT_CHARS,
  QA_MAX_CONTEXT_CHARS,
  RETRIEVAL_PASSAGE_CHARS,
} from "../constants";
import { splitPassages, selectPassages } from "../retrieval";
import type { AskRequest, AskResponse } from "../messaging/messages";

export interface AnswerSessionDeps {
  getApiKey(): Promise<string | undefined>;
  provider: AIProvider;
  emit(message: AskResponse): void;
  /** Model id; the provider default when omitted. */
  model?: string;
  /** True when the provider has no default model, so `model` must be set. */
  modelRequired?: boolean;
  /** Model-aware input budget; defaults to MAX_INPUT_CHARS. */
  maxInputChars?: number;
  /** Optional diagnostics hook for failures. Receives errors only, never content. */
  onError?(error: unknown): void;
}

/**
 * Answers one question about the article in `request`: picks the passages that best match
 * the question (all of them when the article fits the budget), sends only those to the AI
 * and streams a cited answer. Never throws; nothing is emitted after `signal` aborts.
 */
export async function runAnswer(
  { question, article, locale, readingLevel }: AskRequest,
  deps: AnswerSessionDeps,
  signal: AbortSignal,
): Promise<void> {
  const emit = (message: AskResponse) => {
    if (!signal.aborted) deps.emit(message);
  };

  try {
    const apiKey = await deps.getApiKey();
    if (!apiKey) {
      emit({ type: "error", code: "no_key" });
      return;
    }
    if (deps.modelRequired && deps.model === undefined) {
      emit({ type: "error", code: "no_model" });
      return;
    }
    if (article.text.trim() === "") {
      emit({ type: "error", code: "no_content" });
      return;
    }

    // Per question: never more than QA_MAX_CONTEXT_CHARS, never more than the model takes,
    // but always room for at least one passage.
    const budget = Math.max(
      RETRIEVAL_PASSAGE_CHARS,
      Math.min(QA_MAX_CONTEXT_CHARS, deps.maxInputChars ?? MAX_INPUT_CHARS),
    );
    const passages = splitPassages(article.text, article.lang);
    const selected = selectPassages(passages, question, budget, article.lang);

    emit({
      type: "sources",
      passages: selected.map(({ id, start, end }) => ({ id, start, end })),
    });

    const chunks = deps.provider.answerQuestion(
      {
        title: article.title,
        question,
        passages: selected.map(({ id, text }) => ({ id, text })),
        lang: article.lang,
        outputLocale: locale,
        readingLevel,
        partial: selected.length < passages.length,
      },
      deps.model === undefined
        ? { apiKey, signal }
        : { apiKey, signal, model: deps.model },
    );
    for await (const chunk of chunks) emit({ type: "answerChunk", chunk });

    emit({ type: "answerDone" });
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
