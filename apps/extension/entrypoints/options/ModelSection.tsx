import {
  type AIErrorCode,
  contextTokensFor,
  DEFAULT_CONTEXT_TOKENS,
  type ModelInfo,
  modelIdSchema,
  type ProviderDescriptor,
  type Settings,
  withModelContext,
} from "@focusread/core";
import { useLocale, useT } from "@focusread/ui";
import { type FormEvent, useId, useState } from "react";
import { useHasApiKey } from "@/hooks/useHasApiKey";
import { requestModelList } from "@/lib/runtimeMessages";
import { updateSettings } from "@/lib/settingsStorage";
import {
  fieldClass,
  helpClass,
  labelClass,
  secondaryButtonClass,
} from "@/lib/styles";

const CUSTOM = "__custom__";
/** Placeholder value while no model is chosen (providers without a default). */
const NONE = "";

type LoadState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "loaded"; count: number }
  | { kind: "failed"; code: AIErrorCode };

/**
 * Stores `model` for the provider (the provider default is stored as "no override"), and
 * its context window when the live model list reported one.
 */
function saveModel(
  provider: ProviderDescriptor,
  model: string,
  contextTokens?: number,
) {
  return updateSettings((current) => {
    const models = { ...current.models };
    if (model === provider.defaultModel) delete models[provider.id];
    else models[provider.id] = model;
    const next = { ...current, models };
    return contextTokens === undefined
      ? next
      : withModelContext(next, provider.id, model, contextTokens);
  });
}

function rememberContext(
  provider: ProviderDescriptor,
  model: string,
  contextTokens: number,
) {
  return updateSettings((current) =>
    withModelContext(current, provider.id, model, contextTokens),
  );
}

export function ModelSection({
  provider,
  settings,
}: {
  provider: ProviderDescriptor;
  settings: Settings;
}) {
  const t = useT();
  const locale = useLocale();
  const selectId = useId();
  const customId = useId();
  const customHelpId = useId();
  const hasKey = useHasApiKey(provider.id);
  const current = settings.models[provider.id] ?? provider.defaultModel;
  const isCustom = current !== undefined && !provider.models.includes(current);
  const [customSelected, setCustomSelected] = useState(isCustom);
  const [custom, setCustom] = useState(isCustom ? current : "");
  const [saved, setSaved] = useState(false);
  const [loadedModels, setLoadedModels] = useState<ModelInfo[]>([]);
  const [loadState, setLoadState] = useState<LoadState>({ kind: "idle" });
  const options = [
    ...new Set([...provider.models, ...loadedModels.map((model) => model.id)]),
  ];
  const loadedContext = (id: string) =>
    loadedModels.find((model) => model.id === id)?.contextTokens;
  const numbers = new Intl.NumberFormat(locale);
  const contextTokens =
    current === undefined
      ? undefined
      : contextTokensFor(settings, provider.id, current);

  const onLoadModels = async () => {
    setLoadState({ kind: "loading" });
    const result = await requestModelList(provider.id);
    if (!result.ok) {
      setLoadState({ kind: "failed", code: result.code });
      return;
    }
    setLoadedModels(result.models);
    setLoadState({ kind: "loaded", count: result.models.length });
    const listed = result.models.find((model) => model.id === current);
    if (current !== undefined && listed) {
      setCustomSelected(false);
      if (listed.contextTokens !== undefined) {
        void rememberContext(provider, current, listed.contextTokens);
      }
    }
  };

  const loadMessage = (() => {
    switch (loadState.kind) {
      case "idle":
        return undefined;
      case "loading":
        return t("settings.modelsLoading", { provider: provider.label });
      case "loaded":
        return t("settings.modelsLoaded", { count: loadState.count });
      case "failed":
        return t(`error.${loadState.code}`, { provider: provider.label });
    }
  })();

  const onSaveCustom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = modelIdSchema.safeParse(custom);
    if (!parsed.success) return;
    await saveModel(provider, parsed.data, loadedContext(parsed.data));
    setSaved(true);
  };

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <label htmlFor={selectId} className={labelClass}>
        {t("settings.model")}
      </label>
      <select
        id={selectId}
        value={customSelected ? CUSTOM : (current ?? NONE)}
        onChange={(event) => {
          setSaved(false);
          const value = event.target.value;
          if (value === CUSTOM) {
            setCustomSelected(true);
            return;
          }
          setCustomSelected(false);
          if (value !== NONE) {
            void saveModel(provider, value, loadedContext(value));
          }
        }}
        className={fieldClass}
      >
        {current === undefined && !customSelected && (
          <option value={NONE} disabled>
            {t("settings.modelChoose")}
          </option>
        )}
        {options.map((model) => (
          <option key={model} value={model}>
            {model === provider.defaultModel
              ? t("settings.modelDefault", { model })
              : model}
          </option>
        ))}
        <option value={CUSTOM}>{t("settings.modelCustom")}</option>
      </select>

      {current !== undefined && (
        <p className={helpClass}>
          {contextTokens === undefined
            ? t("settings.contextUnknown", {
                tokens: numbers.format(DEFAULT_CONTEXT_TOKENS),
              })
            : t("settings.contextKnown", {
                tokens: numbers.format(contextTokens),
              })}
        </p>
      )}

      {customSelected && (
        <form
          onSubmit={(event) => void onSaveCustom(event)}
          className="flex flex-col gap-2"
        >
          <label htmlFor={customId} className={labelClass}>
            {t("settings.modelCustomLabel")}
          </label>
          <div className="flex gap-2">
            <input
              id={customId}
              value={custom}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => {
                setSaved(false);
                setCustom(event.target.value);
              }}
              aria-describedby={customHelpId}
              className={fieldClass}
            />
            <button
              type="submit"
              disabled={!modelIdSchema.safeParse(custom).success}
              className={secondaryButtonClass}
            >
              {t("settings.save")}
            </button>
          </div>
          <p id={customHelpId} className={helpClass}>
            {t("settings.modelCustomHelp", { provider: provider.label })}
          </p>
        </form>
      )}
      {provider.defaultModel === undefined && current === undefined && (
        <p className={helpClass}>
          {t("settings.modelNeeded", { provider: provider.label })}
        </p>
      )}
      {hasKey && (
        <button
          type="button"
          onClick={() => void onLoadModels()}
          disabled={loadState.kind === "loading"}
          className={`${secondaryButtonClass} self-start`}
        >
          {t("settings.loadModels", { provider: provider.label })}
        </button>
      )}
      <p role="status" className="text-sm">
        {saved ? t("settings.saved") : loadMessage}
      </p>
    </div>
  );
}
