import {
  estimateReadingMinutes,
  type ProviderDescriptor,
  type ReadingLevel,
  type ReadingPreferences,
} from "@focusread/core";
import { useT } from "@focusread/ui";
import type { ReactNode } from "react";
import { AskSection } from "@/components/AskSection";
import { FullTextSection } from "@/components/FullTextSection";
import {
  errorMessage,
  PartSummary,
  percentOf,
  ReadingProgress,
  Skeleton,
} from "@/components/summary";
import {
  buttonClass,
  linkButtonClass,
  secondaryButtonClass,
} from "@/lib/styles";
import {
  type GenerateOptions,
  nextPartStart,
  type ReadingViewState,
} from "@/entrypoints/sidepanel/useReadingView";

type OnGenerate = (
  readingLevel?: ReadingLevel,
  options?: GenerateOptions,
) => void;

type ReadyState = Extract<ReadingViewState, { status: "ready" }>;

/** True when at least one part has (or is getting) an AI summary. */
export function hasSummary(state: ReadyState): boolean {
  return state.parts.some((part) => part.ai.status !== "error");
}

/**
 * Under the last finished part: continue with the rest of a long article, switch between
 * the normal and simple version, or summarize again.
 */
function SummaryControls({
  state,
  allowRefresh,
  onGenerate,
}: {
  state: ReadyState;
  /** "Summarize again" replaces the saved summary; offered in the side panel only. */
  allowRefresh: boolean;
  onGenerate: OnGenerate;
}) {
  const t = useT();
  const last = state.parts.at(-1);
  if (last?.ai.status !== "done") return null;
  const next = nextPartStart(state);
  const { readingLevel } = state;

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      {next !== undefined && (
        <>
          <p className="text-sm">
            {t("panel.truncated", {
              percent: percentOf(next, state.article.text.length),
            })}
          </p>
          <button
            type="button"
            onClick={() =>
              onGenerate(readingLevel, { startChar: next, reuseArticle: true })
            }
            className={`${buttonClass} self-start`}
          >
            {t("panel.continue")}
          </button>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() =>
            onGenerate(readingLevel === "standard" ? "simple" : "standard", {
              reuseArticle: true,
            })
          }
          className={secondaryButtonClass}
        >
          {t(readingLevel === "standard" ? "panel.simpler" : "panel.standard")}
        </button>
        {allowRefresh && (
          <button
            type="button"
            onClick={() =>
              onGenerate(readingLevel, {
                bypassCache: true,
                reuseArticle: true,
              })
            }
            className={linkButtonClass}
          >
            {t("panel.refresh")}
          </button>
        )}
      </div>
    </div>
  );
}

export function ReadingView({
  state,
  provider,
  preferences,
  tools,
  collapseFullText,
  onToggleFullText,
  onOpenReader,
  allowRefresh = true,
  onGenerate,
}: {
  state: ReadingViewState;
  provider: ProviderDescriptor;
  preferences: ReadingPreferences;
  /** Page tools shown under the header, so they are reachable without scrolling. */
  tools?: ReactNode;
  collapseFullText: boolean;
  onToggleFullText: (collapsed: boolean) => void;
  /** Omitted on the reader page itself. */
  onOpenReader?: () => void;
  /** Show "Summarize again"; the reader page turns it off. */
  allowRefresh?: boolean;
  onGenerate: OnGenerate;
}) {
  const t = useT();

  if (state.status === "idle") {
    return (
      <button
        type="button"
        onClick={() => onGenerate()}
        className={buttonClass}
      >
        {t("panel.makeReadable")}
      </button>
    );
  }

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <p className="text-sm text-muted-foreground" role="status">
          {t("panel.loading")}
        </p>
        <Skeleton />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="text-sm">
          {errorMessage(t, state.code, state.retryAfterMs, provider)}
        </p>
        <button
          type="button"
          onClick={() => onGenerate()}
          className={buttonClass}
        >
          {t("panel.tryAgain")}
        </button>
      </div>
    );
  }

  const { article, parts } = state;
  return (
    <article className="flex flex-col gap-5">
      <header className="sticky top-0 z-10 flex flex-col gap-1 bg-background pt-1 pb-2">
        <h2 className="text-base leading-snug font-semibold">
          {article.title}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t("panel.readingTime", {
            minutes: estimateReadingMinutes(article.wordCount),
          })}
        </p>
        <ReadingProgress />
      </header>

      {onOpenReader && (
        <button
          type="button"
          onClick={onOpenReader}
          className={`${secondaryButtonClass} self-start`}
        >
          {t("panel.openReader")}
        </button>
      )}

      {tools}

      {parts.map((part, index) => (
        <PartSummary
          key={part.start}
          part={part}
          index={index}
          partCount={parts.length}
          articleLength={article.text.length}
          readingLevel={state.readingLevel}
          provider={provider}
          onRetry={() =>
            onGenerate(state.readingLevel, {
              startChar: part.start,
              reuseArticle: true,
            })
          }
        />
      ))}
      <SummaryControls
        state={state}
        allowRefresh={allowRefresh}
        onGenerate={onGenerate}
      />

      <AskSection
        article={article}
        readingLevel={state.readingLevel}
        provider={provider}
      />

      <FullTextSection
        text={article.text}
        lang={article.lang}
        preferences={preferences}
        collapsed={collapseFullText}
        collapsible={hasSummary(state)}
        onToggle={onToggleFullText}
      />
    </article>
  );
}
