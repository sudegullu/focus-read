import {
  PRODUCT_NAME,
  type ProviderDescriptor,
  PROVIDERS,
  resolveLocale,
} from "@focusread/core";
import { I18nProvider, useT } from "@focusread/ui";
import { useHasApiKey } from "@/hooks/useHasApiKey";
import { useSettings } from "@/hooks/useSettings";
import { openSettings } from "@/lib/browserApi";
import { buttonClass, linkButtonClass } from "@/lib/styles";
import { ReadingView } from "./ReadingView";
import { useReadingView } from "./useReadingView";

function Panel({ provider }: { provider: ProviderDescriptor }) {
  const t = useT();
  const hasKey = useHasApiKey(provider.id);
  const { state, generate } = useReadingView();

  if (hasKey === undefined) return null;

  return (
    <div className="flex flex-col gap-6">
      {hasKey ? (
        <ReadingView
          state={state}
          provider={provider}
          onGenerate={() => void generate()}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <p>{t("panel.noKey", { provider: provider.label })}</p>
          <button
            type="button"
            onClick={() => void openSettings()}
            className={buttonClass}
          >
            {t("panel.openSettings")}
          </button>
        </div>
      )}
      {hasKey && (
        <button
          type="button"
          onClick={() => void openSettings()}
          className={linkButtonClass}
        >
          {t("panel.settings")}
        </button>
      )}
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
        <Panel provider={PROVIDERS[settings.providerId]} />
      </main>
    </I18nProvider>
  );
}
