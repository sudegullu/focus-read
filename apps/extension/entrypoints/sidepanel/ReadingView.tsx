import {
  type AppErrorCode,
  estimateReadingMinutes,
  type ProviderDescriptor,
} from "@focusread/core";
import { type Translate, useT } from "@focusread/ui";
import { openSettings } from "@/lib/browserApi";
import { buttonClass } from "@/lib/styles";
import type { ReadingViewState } from "./useReadingView";

const MS_PER_SECOND = 1_000;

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

export function ReadingView({
  state,
  provider,
  onGenerate,
}: {
  state: ReadingViewState;
  provider: ProviderDescriptor;
  onGenerate: () => void;
}) {
  const t = useT();
  const busy = state.status === "loading" || state.status === "streaming";

  return (
    <section className="flex flex-col gap-4" aria-busy={busy}>
      {state.status === "idle" && (
        <button type="button" onClick={onGenerate} className={buttonClass}>
          {t("panel.makeReadable")}
        </button>
      )}

      {state.status === "loading" && (
        <>
          <p className="text-sm text-muted-foreground" role="status">
            {t("panel.loading")}
          </p>
          <Skeleton />
        </>
      )}

      {(state.status === "streaming" || state.status === "done") && (
        <article className="flex flex-col gap-3">
          <header className="flex flex-col gap-1">
            <h2 className="text-base leading-snug font-semibold">
              {state.title}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("panel.readingTime", {
                minutes: estimateReadingMinutes(state.wordCount),
              })}
            </p>
          </header>
          {state.truncated && (
            <p className="rounded-md bg-muted px-3 py-2 text-sm">
              {t("panel.truncated")}
            </p>
          )}
          <h3 className="text-sm font-semibold tracking-wide uppercase">
            {t("panel.tldrHeading")}
          </h3>
          <ul
            className="flex list-disc flex-col gap-2 pl-5 leading-relaxed"
            aria-live="polite"
          >
            {state.tldr.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
          {state.sections.length > 0 && (
            <>
              <h3 className="mt-2 text-sm font-semibold tracking-wide uppercase">
                {t("panel.sectionsHeading")}
              </h3>
              <ol className="flex flex-col gap-5" aria-live="polite">
                {state.sections.map((section, index) => (
                  <li
                    key={index}
                    className="flex flex-col gap-1.5 border-l-2 border-primary/40 pl-3"
                  >
                    <h4 className="leading-snug font-semibold">
                      {section.title}
                    </h4>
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
          {state.status === "streaming" && <Skeleton />}
          {state.status === "done" && (
            <button type="button" onClick={onGenerate} className={buttonClass}>
              {t("panel.tryAgain")}
            </button>
          )}
        </article>
      )}

      {state.status === "error" && (
        <div className="flex flex-col gap-3">
          <p role="alert" className="text-sm">
            {errorMessage(t, state.code, state.retryAfterMs, provider)}
          </p>
          {state.code === "no_key" || state.code === "no_model" ? (
            <button
              type="button"
              onClick={() => void openSettings()}
              className={buttonClass}
            >
              {t("panel.openSettings")}
            </button>
          ) : (
            <button type="button" onClick={onGenerate} className={buttonClass}>
              {t("panel.tryAgain")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
