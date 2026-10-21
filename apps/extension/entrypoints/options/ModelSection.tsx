import {
  modelIdSchema,
  type ProviderDescriptor,
  type Settings,
} from "@focusread/core";
import { useT } from "@focusread/ui";
import { type FormEvent, useId, useState } from "react";
import { updateSettings } from "@/lib/settingsStorage";
import {
  fieldClass,
  helpClass,
  labelClass,
  secondaryButtonClass,
} from "@/lib/styles";

const CUSTOM = "__custom__";

/** Stores `model` for the provider; the provider default is stored as "no override". */
function saveModel(provider: ProviderDescriptor, model: string) {
  return updateSettings((current) => {
    const models = { ...current.models };
    if (model === provider.defaultModel) delete models[provider.id];
    else models[provider.id] = model;
    return { ...current, models };
  });
}

export function ModelSection({
  provider,
  settings,
}: {
  provider: ProviderDescriptor;
  settings: Settings;
}) {
  const t = useT();
  const selectId = useId();
  const customId = useId();
  const customHelpId = useId();
  const current = settings.models[provider.id] ?? provider.defaultModel;
  const isCurated = provider.models.includes(current);
  const [customSelected, setCustomSelected] = useState(!isCurated);
  const [custom, setCustom] = useState(isCurated ? "" : current);
  const [saved, setSaved] = useState(false);

  const onSaveCustom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = modelIdSchema.safeParse(custom);
    if (!parsed.success) return;
    await saveModel(provider, parsed.data);
    setSaved(true);
  };

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <label htmlFor={selectId} className={labelClass}>
        {t("settings.model")}
      </label>
      <select
        id={selectId}
        value={customSelected ? CUSTOM : current}
        onChange={(event) => {
          setSaved(false);
          const value = event.target.value;
          if (value === CUSTOM) {
            setCustomSelected(true);
            return;
          }
          setCustomSelected(false);
          void saveModel(provider, value);
        }}
        className={fieldClass}
      >
        {provider.models.map((model) => (
          <option key={model} value={model}>
            {model === provider.defaultModel
              ? t("settings.modelDefault", { model })
              : model}
          </option>
        ))}
        <option value={CUSTOM}>{t("settings.modelCustom")}</option>
      </select>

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
      <p role="status" className="text-sm">
        {saved ? t("settings.saved") : undefined}
      </p>
    </div>
  );
}
