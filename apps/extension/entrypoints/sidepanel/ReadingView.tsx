import {
  type AppErrorCode,
  estimateReadingMinutes,
  type KeyTermChunk,
  type ProviderDescriptor,
  type ReadingLevel,
  type ReadingPreferences,
} from "@focusread/core";
import { type Translate, useLocale, useT } from "@focusread/ui";
import { type ReactNode, useId, useState } from "react";
import { useScrollProgress } from "@/hooks/useScrollProgress";
import { openSettings } from "@/lib/browserApi";
import { requestSetActionItemChecked } from "@/lib/runtimeMessages";
import {
  buttonClass,
  linkButtonClass,
  secondaryButtonClass,
} from "@/lib/styles";
import { ReaderText } from "@/components/ReaderText";
import type { AiState, Article, ReadingViewState } from "./useReadingView";

const MS_PER_SECOND = 1_000;
const PERCENT = 100;

function errorMessage(
  t: Translate,
  code: AppErrorCode,
  retryAfterMs: number | undefined,
  provider: ProviderDescriptor,
): string {
  if (code === "rate_limited" && retryAfterMs !== undefined) {
    return t("error.rate_limited_wait", {
      seconds: Math.ceil(retryAfterMs / MS_PER_SECOND),
    });
  }
  return t(`error.${code}`, { provider: provider.label });
}

function Skeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {[100, 92, 80].map((width) => (
        <div
          key={width}
          className="h-4 rounded bg-muted motion-safe:animate-pulse"
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}

/** Own component so that only this bar re-renders while scrolling. */
function ReadingProgress() {
  const t = useT();
  const percent = Math.round(useScrollProgress() * PERCENT);
  return (
    <div
      role="progressbar"
      aria-label={t("panel.progressLabel")}
      aria-valuemin={0}
      aria-valuemax={PERCENT}
      aria-valuenow={percent}
      className="h-1 w-full overflow-hidden rounded bg-muted"
    >
      <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}

function SettingsButton() {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => void openSettings()}
      className={`${secondaryButtonClass} self-start`}
    >
      {t("panel.openSettings")}
    </button>
  );
}

const headingClass = "text-sm font-semibold tracking-wide uppercase";

/** Tasks found in the article. Ticks are kept only while this summary is open. */
function ActionItems({
  items,
  initiallyChecked,
  cacheKey,
}: {
  items: string[];
  initiallyChecked: readonly number[];
  /** Set once the summary is saved; ticks are then stored with it. */
  cacheKey: string | undefined;
}) {
  const t = useT();
  const [done, setDone] = useState<ReadonlySet<number>>(
    () => new Set(initiallyChecked),
  );
  const toggle = (index: number) => {
    const checked = !done.has(index);
    setDone((current) => {
      const next = new Set(current);
      if (checked) next.add(index);
      else next.delete(index);
      return next;
    });
    if (cacheKey !== undefined) {
      void requestSetActionItemChecked(cacheKey, index, checked);
    }
  };

  return (
    <>
      <h3 className={`mt-2 ${headingClass}`}>
        {t("panel.actionItemsHeading")}
      </h3>
      <ul className="flex flex-col gap-2" aria-live="polite">
        {items.map((item, index) => {
          const id = `action-${String(index)}`;
          return (
            <li key={index} className="flex items-start gap-2">
              <input
                id={id}
                type="checkbox"
                checked={done.has(index)}
                onChange={() => toggle(index)}
                className="mt-1 size-4 shrink-0 accent-primary"
              />
              <label
                htmlFor={id}
                className={
                  done.has(index)
                    ? "leading-relaxed text-muted-foreground line-through"
                    : "leading-relaxed"
                }
              >
                {item}
              </label>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function KeyTerms({ terms }: { terms: KeyTermChunk[] }) {
  const t = useT();
  return (
    <>
      <h3 className={`mt-2 ${headingClass}`}>{t("panel.keyTermsHeading")}</h3>
      <dl className="flex flex-col gap-2" aria-live="polite">
        {terms.map((term, index) => (
          <div key={index}>
            <dt className="font-semibold">{term.term}</dt>
            <dd className="leading-relaxed">{term.explanation}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function AiSummary({
  ai,
  article,
  readingLevel,
  provider,
  onGenerate,
}: {
  ai: AiState;
  article: Article;
  readingLevel: ReadingLevel;
  provider: ProviderDescriptor;
  onGenerate: (
    readingLevel?: ReadingLevel,
    options?: { bypassCache?: boolean },
  ) => void;
}) {
  const t = useT();
  const locale = useLocale();

  if (ai.status === "error") {
    if (ai.code === "no_key") {
      return (
        <div className="flex flex-col gap-2 rounded-md bg-muted p-3">
          <p className="text-sm">
            {t("panel.aiNeedsKey", { provider: provider.label })}
          </p>
          <SettingsButton />
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-2 rounded-md bg-muted p-3">
        <p role="alert" className="text-sm">
          {errorMessage(t, ai.code, ai.retryAfterMs, provider)}
        </p>
        {ai.code === "no_model" ? (
          <SettingsButton />
        ) : (
          <button
            type="button"
            onClick={() => onGenerate(readingLevel)}
            className={`${secondaryButtonClass} self-start`}
          >
            {t("panel.tryAgain")}
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      className="flex flex-col gap-3"
      aria-busy={ai.status === "streaming"}
    >
      {ai.savedAt !== undefined && (
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {t("panel.savedSummary", {
            date: new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(ai.savedAt),
          })}
        </p>
      )}
      {article.truncated && (
        <p className="rounded-md bg-muted px-3 py-2 text-sm">
          {t("panel.truncated")}
        </p>
      )}
      <div className="flex items-center gap-2">
        <h3 className={headingClass}>{t("panel.tldrHeading")}</h3>
        {readingLevel === "simple" && (
          <span className="rounded bg-muted px-2 py-0.5 text-xs">
            {t("panel.simpleBadge")}
          </span>
        )}
      </div>
      <ul
        className="flex list-disc flex-col gap-2 pl-5 leading-relaxed"
        aria-live="polite"
      >
        {ai.tldr.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
      {ai.actionItems.length > 0 && (
        <ActionItems
          items={ai.actionItems}
          initiallyChecked={ai.checkedActionItems}
          cacheKey={ai.cacheKey}
        />
      )}
      {ai.sections.length > 0 && (
        <>
          <h3 className={`mt-2 ${headingClass}`}>
            {t("panel.sectionsHeading")}
          </h3>
          <ol className="flex flex-col gap-5" aria-live="polite">
            {ai.sections.map((section, index) => (
              <li
                key={index}
                className="flex flex-col gap-1.5 border-l-2 border-primary/40 pl-3"
              >
                <h4 className="leading-snug font-semibold">{section.title}</h4>
                <p className="leading-relaxed">{section.summary}</p>
                {section.keyPoints.length > 0 && (
                  <ul
                    aria-label={t("panel.keyPoints")}
                    className="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed"
                  >
                    {section.keyPoints.map((point, pointIndex) => (
                      <li key={pointIndex}>{point}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
      {ai.keyTerms.length > 0 && <KeyTerms terms={ai.keyTerms} />}
      {ai.status === "streaming" && <Skeleton />}
      {ai.status === "done" && (
        <div className="flex flex-wrap items-center gap-3">
          {readingLevel === "standard" ? (
            <button
              type="button"
              onClick={() => onGenerate("simple")}
              className={secondaryButtonClass}
            >
              {t("panel.simpler")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onGenerate("standard")}
              className={secondaryButtonClass}
            >
              {t("panel.standard")}
            </button>
          )}
          <button
            type="button"
            onClick={() => onGenerate(readingLevel, { bypassCache: true })}
            className={linkButtonClass}
          >
            {t("panel.refresh")}
          </button>
        </div>
      )}
    </section>
  );
}

export function ReadingView({
  state,
  provider,
  preferences,
  tools,
  onGenerate,
}: {
  state: ReadingViewState;
  provider: ProviderDescriptor;
  preferences: ReadingPreferences;
  /** Page tools shown under the header, so they are reachable without scrolling. */
  tools?: ReactNode;
  onGenerate: (
    readingLevel?: ReadingLevel,
    options?: { bypassCache?: boolean },
  ) => void;
}) {
  const t = useT();
  const fullTextId = useId();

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

  const { article, ai } = state;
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

      {tools}

      <AiSummary
        ai={ai}
        article={article}
        readingLevel={state.readingLevel}
        provider={provider}
        onGenerate={onGenerate}
      />

      <section aria-labelledby={fullTextId} className="flex flex-col gap-2">
        <h3
          id={fullTextId}
          className="text-sm font-semibold tracking-wide uppercase"
        >
          {t("panel.fullText")}
        </h3>
        <ReaderText
          text={article.text}
          lang={article.lang}
          preferences={preferences}
        />
      </section>
    </article>
  );
}
