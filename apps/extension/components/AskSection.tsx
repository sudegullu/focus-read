import {
  type PassageRef,
  type ProviderDescriptor,
  QA_MAX_QUESTION_CHARS,
  type ReadingLevel,
} from "@focusread/core";
import { cn, useT } from "@focusread/ui";
import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import {
  errorMessage,
  headingClass,
  SettingsButton,
  Skeleton,
} from "@/components/summary";
import type { Article } from "@/entrypoints/sidepanel/useReadingView";
import { type AnswerLine, type AskEntry, useAsk } from "@/hooks/useAsk";
import {
  buttonClass,
  fieldClass,
  helpClass,
  labelClass,
  secondaryButtonClass,
} from "@/lib/styles";

const sourceButtonClass = cn(secondaryButtonClass, "px-2 py-0.5 text-xs");

/** One answer line; each source it cites can be opened to show the passage it came from. */
function AnswerLineItem({
  line,
  passages,
  article,
}: {
  line: AnswerLine;
  passages: PassageRef[];
  article: Article;
}) {
  const t = useT();
  const idPrefix = useId();
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set());

  const cited = line.sources.flatMap((id) => {
    const passage = passages.find((candidate) => candidate.id === id);
    return passage ? [passage] : [];
  });

  const toggle = (id: number) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <li className="flex flex-col gap-1.5">
      <span>{line.text}</span>
      {cited.length > 0 && (
        <>
          <span className="flex flex-wrap gap-1.5">
            {cited.map((passage) => (
              <button
                key={passage.id}
                type="button"
                aria-expanded={open.has(passage.id)}
                aria-controls={`${idPrefix}-${String(passage.id)}`}
                onClick={() => toggle(passage.id)}
                className={sourceButtonClass}
              >
                {t("ask.source", { n: passage.id })}
              </button>
            ))}
          </span>
          {cited.map((passage) => (
            <blockquote
              key={passage.id}
              id={`${idPrefix}-${String(passage.id)}`}
              hidden={!open.has(passage.id)}
              lang={article.lang}
              className="border-l-2 border-primary/40 pl-3 text-sm leading-relaxed whitespace-pre-line text-muted-foreground"
            >
              {article.text.slice(passage.start, passage.end)}
            </blockquote>
          ))}
        </>
      )}
    </li>
  );
}

function AskEntryView({
  entry,
  article,
  provider,
  onRetry,
}: {
  entry: AskEntry;
  article: Article;
  provider: ProviderDescriptor;
  onRetry: (question: string) => void;
}) {
  const t = useT();
  const { status, lines } = entry;
  const code = entry.code ?? "unknown";
  // A finished answer with no lines would be blank; treat it as "not found".
  const notFound = entry.notFound || (status === "done" && lines.length === 0);

  return (
    <li className="flex flex-col gap-2" aria-busy={status === "streaming"}>
      <h4 className="rounded-md bg-muted px-3 py-2 text-sm leading-snug font-semibold">
        {entry.question}
      </h4>
      {lines.length > 0 && (
        <ul
          className="flex list-disc flex-col gap-2 pl-5 leading-relaxed"
          aria-live="polite"
        >
          {lines.map((line, index) => (
            <AnswerLineItem
              key={index}
              line={line}
              passages={entry.passages}
              article={article}
            />
          ))}
        </ul>
      )}
      {notFound && <p className="text-sm">{t("ask.notFound")}</p>}
      {status === "streaming" && !notFound && (
        <div role="status" aria-live="polite" className="flex flex-col gap-2">
          {lines.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("ask.thinking")}</p>
          )}
          <Skeleton />
        </div>
      )}
      {status === "stopped" && lines.length === 0 && !notFound && (
        <p className="text-sm text-muted-foreground">{t("ask.stopped")}</p>
      )}
      {status === "error" && (
        <div className="flex flex-col gap-2 rounded-md bg-muted p-3">
          <p role="alert" className="text-sm">
            {errorMessage(t, code, entry.retryAfterMs, provider)}
          </p>
          {code === "no_key" || code === "no_model" ? (
            <SettingsButton />
          ) : (
            <button
              type="button"
              onClick={() => onRetry(entry.question)}
              className={`${secondaryButtonClass} self-start`}
            >
              {t("panel.tryAgain")}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Ask a question about the article on screen. Only the question and the matching passages
 * reach the AI provider, and only when the user presses Ask.
 */
export function AskSection({
  article,
  readingLevel,
  provider,
}: {
  article: Article;
  readingLevel: ReadingLevel;
  provider: ProviderDescriptor;
}) {
  const t = useT();
  const headingId = useId();
  const inputId = useId();
  const privacyId = useId();
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { entries, ask, stop, streaming } = useAsk(article, readingLevel);

  // The Stop button disappears when the answer ends; focus must not fall back to the page.
  const stopButtonRef = useCallback((node: HTMLButtonElement | null) => {
    if (!node) return;
    return () => {
      if (document.activeElement === node) inputRef.current?.focus();
    };
  }, []);

  const submit = () => {
    const question = input.trim();
    if (question === "") return;
    ask(question);
    setInput("");
    inputRef.current?.focus();
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    event.preventDefault();
    submit();
  };

  const retry = (question: string) => {
    ask(question);
    inputRef.current?.focus();
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h3 id={headingId} className={headingClass}>
        {t("ask.heading")}
      </h3>
      <form onSubmit={onSubmit} className="flex flex-col gap-2">
        <label htmlFor={inputId} className={labelClass}>
          {t("ask.label")}
        </label>
        <textarea
          id={inputId}
          ref={inputRef}
          rows={2}
          maxLength={QA_MAX_QUESTION_CHARS}
          value={input}
          placeholder={t("ask.placeholder")}
          aria-describedby={privacyId}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={onKeyDown}
          className={cn(fieldClass, "resize-y")}
        />
        <p id={privacyId} className={helpClass}>
          {t("ask.privacy", { provider: provider.label })}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={input.trim() === ""}
            className={buttonClass}
          >
            {t("ask.submit")}
          </button>
          {streaming && (
            <button
              type="button"
              ref={stopButtonRef}
              onClick={stop}
              className={secondaryButtonClass}
            >
              {t("ask.stop")}
            </button>
          )}
        </div>
      </form>
      {entries.length > 0 && (
        <ol className="flex flex-col gap-4">
          {entries.map((entry) => (
            <AskEntryView
              key={entry.id}
              entry={entry}
              article={article}
              provider={provider}
              onRetry={retry}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
