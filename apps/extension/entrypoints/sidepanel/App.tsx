import {
  DEFAULT_PROVIDER_ID,
  detectLocale,
  PRODUCT_NAME,
  PROVIDERS,
} from "@focusread/core";
import { I18nProvider, useT } from "@focusread/ui";
import { useState } from "react";
import { KeyForm } from "./KeyForm";
import { ReadingView } from "./ReadingView";
import { linkButtonClass } from "./styles";
import { useHasApiKey } from "./useApiKey";
import { useReadingView } from "./useReadingView";

const provider = PROVIDERS[DEFAULT_PROVIDER_ID];

function Panel() {
  const t = useT();
  const hasKey = useHasApiKey(provider.id);
  const [editingKey, setEditingKey] = useState(false);
  const { state, generate } = useReadingView();

  if (hasKey === undefined) return null;

  const showKeyForm = !hasKey || editingKey;

  return showKeyForm ? (
    <KeyForm provider={provider} onSaved={() => setEditingKey(false)} />
  ) : (
    <div className="flex flex-col gap-6">
      <ReadingView
        state={state}
        provider={provider}
        onGenerate={() => void generate()}
      />
      <button
        type="button"
        onClick={() => setEditingKey(true)}
        className={linkButtonClass}
      >
        {t("key.change")}
      </button>
    </div>
  );
}

export function App() {
  return (
    <I18nProvider locale={detectLocale(navigator.languages)}>
      <main className="mx-auto flex max-w-prose flex-col gap-4 p-4">
        <h1 className="text-lg font-semibold">{PRODUCT_NAME}</h1>
        <Panel />
      </main>
    </I18nProvider>
  );
}
