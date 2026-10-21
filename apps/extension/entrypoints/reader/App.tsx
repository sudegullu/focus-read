import {
  PRODUCT_NAME,
  PROVIDERS,
  resolveLocale,
  type Settings,
} from "@focusread/core";
import { I18nProvider, useT } from "@focusread/ui";
import { useEffect, useState } from "react";
import { ReadingView } from "@/components/ReadingView";
import {
  type ReadingViewState,
  useReadingView,
} from "@/entrypoints/sidepanel/useReadingView";
import { useSettings } from "@/hooks/useSettings";
import { getReaderSnapshot, type ReaderSnapshot } from "@/lib/readerSnapshot";
import { updateSettings } from "@/lib/settingsStorage";

/** `undefined` while loading, `null` when the snapshot is gone. */
function useSnapshot(): ReaderSnapshot | null | undefined {
  const [id] = useState(() => new URLSearchParams(location.search).get("id"));
  const [snapshot, setSnapshot] = useState<ReaderSnapshot | null | undefined>(
    undefined,
  );

  useEffect(() => {
    if (id === null) return;
    let active = true;
    void getReaderSnapshot(id).then((found) => {
      if (active) setSnapshot(found ?? null);
    });
    return () => {
      active = false;
    };
  }, [id]);

  return id === null ? null : snapshot;
}

/** Only http(s) links are shown, so a stored URL can never become a script link. */
function safeSourceUrl(url: string | undefined): string | undefined {
  if (url === undefined) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The reading view in its own tab. It summarizes from the article text it holds
 * (never by extracting a page), so "summarize the rest" works here too.
 */
function Reader({
  snapshot,
  settings,
}: {
  snapshot: ReaderSnapshot;
  settings: Settings;
}) {
  const t = useT();
  const { article } = snapshot;
  const initialState: ReadingViewState = {
    status: "ready",
    readingLevel: snapshot.readingLevel,
    article: {
      title: article.title,
      wordCount: article.wordCount,
      text: article.text,
      lang: article.lang,
    },
    parts: snapshot.parts,
  };
  const { state, generate } = useReadingView({
    source: { kind: "text", article },
    initialState,
  });
  const sourceUrl = safeSourceUrl(snapshot.sourceUrl);

  useEffect(() => {
    document.title = `${article.title} · ${PRODUCT_NAME}`;
  }, [article.title]);

  return (
    <>
      <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
        <span>{PRODUCT_NAME}</span>
        {sourceUrl && (
          <a
            href={sourceUrl}
            rel="noreferrer"
            className="underline underline-offset-4 hover:text-foreground"
          >
            {t("reader.source")}
          </a>
        )}
      </p>
      <ReadingView
        state={state}
        provider={PROVIDERS[settings.providerId]}
        preferences={settings.reading}
        allowRefresh={false}
        collapseFullText={settings.collapseFullText}
        onToggleFullText={(collapseFullText) =>
          void updateSettings((current) => ({ ...current, collapseFullText }))
        }
        onGenerate={(readingLevel, options) =>
          void generate(readingLevel, options)
        }
      />
    </>
  );
}

function Expired() {
  const t = useT();
  return <p role="alert">{t("reader.expired")}</p>;
}

/** A reading view opened from the side panel in its own tab, for reading at full width. */
export function App() {
  const settings = useSettings();
  const snapshot = useSnapshot();
  if (settings === undefined || snapshot === undefined) return null;

  return (
    <I18nProvider locale={resolveLocale(settings.locale, navigator.languages)}>
      <main className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
        {snapshot === null ? (
          <Expired />
        ) : (
          <Reader snapshot={snapshot} settings={settings} />
        )}
      </main>
    </I18nProvider>
  );
}
