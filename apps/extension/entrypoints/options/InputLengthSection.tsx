import {
  approximateWords,
  contextTokensFor,
  INPUT_LENGTH_CHARS,
  INPUT_LENGTHS,
  inputBudget,
  type InputLength,
  type MessageKey,
  modelFor,
  type ProviderDescriptor,
  type Settings,
} from "@focusread/core";
import { useLocale, useT } from "@focusread/ui";
import { useId } from "react";
import { updateSettings } from "@/lib/settingsStorage";
import { fieldClass, helpClass, labelClass } from "@/lib/styles";

const LENGTH_LABELS: Record<InputLength, MessageKey> = {
  short: "settings.inputLengthShort",
  medium: "settings.inputLengthMedium",
  long: "settings.inputLengthLong",
  max: "settings.inputLengthMax",
};

function isInputLength(value: string): value is InputLength {
  return (INPUT_LENGTHS as readonly string[]).includes(value);
}

/** "Long articles": how much of an article is sent to the AI. */
export function InputLengthSection({
  provider,
  settings,
}: {
  provider: ProviderDescriptor;
  settings: Settings;
}) {
  const t = useT();
  const locale = useLocale();
  const selectId = useId();
  const helpId = useId();
  const numbers = new Intl.NumberFormat(locale);
  const model = modelFor(settings, provider.id);
  const contextTokens =
    model === undefined
      ? undefined
      : contextTokensFor(settings, provider.id, model);
  const budget = inputBudget(settings.inputLength, contextTokens);

  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      <label htmlFor={selectId} className={labelClass}>
        {t("settings.inputLength")}
      </label>
      <select
        id={selectId}
        value={settings.inputLength}
        aria-describedby={helpId}
        onChange={(event) => {
          const inputLength = event.target.value;
          if (isInputLength(inputLength)) {
            void updateSettings((current) => ({ ...current, inputLength }));
          }
        }}
        className={fieldClass}
      >
        {INPUT_LENGTHS.map((length) => (
          <option key={length} value={length}>
            {t(LENGTH_LABELS[length], {
              words: numbers.format(
                approximateWords(INPUT_LENGTH_CHARS[length]),
              ),
            })}
          </option>
        ))}
      </select>
      <p id={helpId} className={helpClass}>
        {t("settings.inputLengthHelp")}
      </p>
      {budget.limitedByModel && (
        <p className="rounded-md bg-muted px-3 py-2 text-sm">
          {t("settings.inputLimitedByModel", {
            words: numbers.format(approximateWords(budget.chars)),
          })}
        </p>
      )}
    </div>
  );
}
