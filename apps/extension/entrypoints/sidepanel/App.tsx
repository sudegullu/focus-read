import {
  PRODUCT_NAME,
  type ProviderDescriptor,
  PROVIDERS,
  resolveLocale,
  type Settings,
} from "@focusread/core";
import { I18nProvider, useT } from "@focusread/ui";
import { useActiveSite } from "@/hooks/useActiveSite";
import { useHasApiKey } from "@/hooks/useHasApiKey";
import { useSettings } from "@/hooks/useSettings";
import { getActiveTab, openSettings } from "@/lib/browserApi";
import { openReaderPage } from "@/lib/readerSnapshot";
import { updateSettings } from "@/lib/settingsStorage";
import { helpClass, linkButtonClass } from "@/lib/styles";
import { OverlayControls } from "./OverlayControls";
import { ReadingView } from "@/components/ReadingView";
import { SiteToggle } from "./SiteToggle";
import { useAutoGenerate } from "./useAutoGenerate";
import { type ReadingViewState, useReadingView } from "./useReadingView";

/** Opens the current reading view, as it is now, in its own tab. */
async function openInReaderPage(state: ReadingViewState): Promise<void> {
  if (state.status !== "ready") return;
  const sourceUrl = (await getActiveTab())?.url;
  await openReaderPage({
    createdAt: Date.now(),
    ...(sourceUrl === undefined ? {} : { sourceUrl }),
    readingLevel: state.readingLevel,
    article: {
      title: state.article.title,
      wordCount: state.article.wordCount,
      text: state.article.text,
      ...(state.article.lang === undefined ? {} : { lang: state.article.lang }),
    },
    // The new tab has no live stream: a part still streaming keeps what arrived so far,
    // and a part that has not received its text yet is left out.
    parts: state.parts
      .filter((part) => !part.awaitingText)
      .map((part) =>
        part.ai.status === "streaming"
          ? { ...part, ai: { ...part.ai, status: "done" as const } }
          : part,
      ),
  });
}

function Panel({
  provider,
  settings,
}: {
  provider: ProviderDescriptor;
  settings: Settings;
}) {
  const t = useT();
  const hasKey = useHasApiKey(provider.id);
  const { state, generate } = useReadingView();
  const site = useActiveSite();
  useAutoGenerate(generate, settings.allowedSites);
  const siteAllowed =
    site !== undefined && settings.allowedSites.includes(site);

  return (
    <div className="flex flex-col gap-6">
      {/* The reading view works without a key; only the AI summary needs one. */}
      <ReadingView
        state={state}
        provider={provider}
        preferences={settings.reading}
        tools={<OverlayControls />}
        collapseFullText={settings.collapseFullText}
        onToggleFullText={(collapseFullText) =>
          void updateSettings((current) => ({ ...current, collapseFullText }))
        }
        onOpenReader={() => void openInReaderPage(state)}
        onGenerate={(readingLevel, options) =>
          void generate(readingLevel, options)
        }
      />
      {state.status === "idle" && hasKey === false && (
        <p className={helpClass}>
          {t("panel.aiNeedsKey", { provider: provider.label })}
        </p>
      )}
      {site !== undefined && (state.status === "ready" || siteAllowed) && (
        <SiteToggle origin={site} allowed={siteAllowed} />
      )}
      <button
        type="button"
        onClick={() => void openSettings()}
        className={linkButtonClass}
      >
        {t("panel.settings")}
      </button>
    </div>
  );
}

export function App() {
  const settings = useSettings();
  if (settings === undefined) return null;

  return (
    <I18nProvider locale={resolveLocale(settings.locale, navigator.languages)}>
      <main className="mx-auto flex max-w-prose flex-col gap-4 p-4">
        <h1 className="text-lg font-semibold">{PRODUCT_NAME}</h1>
        <Panel provider={PROVIDERS[settings.providerId]} settings={settings} />
      </main>
    </I18nProvider>
  );
}
