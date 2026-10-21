import {
  DEFAULT_SETTINGS,
  type MessageKey,
  READING_FONTS,
  READING_LIMITS,
  type ReadingFont,
  type ReadingPreferences,
  type Settings,
} from "@focusread/core";
import { useLocale, useT } from "@focusread/ui";
import { useId } from "react";
import { ReaderText } from "@/components/ReaderText";
import { updateSettings } from "@/lib/settingsStorage";
import { fieldClass, labelClass, secondaryButtonClass } from "@/lib/styles";

type NumericPreference = keyof typeof READING_LIMITS;

const SLIDERS: {
  key: NumericPreference;
  label: MessageKey;
  step: number;
  unit: string;
}[] = [
  { key: "fontSizePx", label: "settings.fontSize", step: 1, unit: "px" },
  { key: "lineHeight", label: "settings.lineHeight", step: 0.1, unit: "" },
  {
    key: "letterSpacingEm",
    label: "settings.letterSpacing",
    step: 0.01,
    unit: "em",
  },
  { key: "maxLineWidthCh", label: "settings.lineWidth", step: 5, unit: "ch" },
];

const FONT_LABELS: Record<ReadingFont, MessageKey> = {
  sans: "settings.fontSans",
  serif: "settings.fontSerif",
  mono: "settings.fontMono",
};

function isReadingFont(value: string): value is ReadingFont {
  return (READING_FONTS as readonly string[]).includes(value);
}

function setReading(patch: Partial<ReadingPreferences>) {
  return updateSettings((current) => ({
    ...current,
    reading: { ...current.reading, ...patch },
  }));
}

function Slider({
  preference,
  value,
}: {
  preference: (typeof SLIDERS)[number];
  value: number;
}) {
  const t = useT();
  const id = useId();
  const limits = READING_LIMITS[preference.key];
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={labelClass}>
        {t(preference.label)}: {value}
        {preference.unit}
      </label>
      <input
        id={id}
        type="range"
        min={limits.min}
        max={limits.max}
        step={preference.step}
        value={value}
        onChange={(event) =>
          void setReading({ [preference.key]: Number(event.target.value) })
        }
        className="accent-primary"
      />
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary"
      />
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
    </div>
  );
}

export function ReadingSection({ settings }: { settings: Settings }) {
  const t = useT();
  const locale = useLocale();
  const fontId = useId();
  const previewId = useId();
  const { reading } = settings;

  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={fontId} className={labelClass}>
          {t("settings.font")}
        </label>
        <select
          id={fontId}
          value={reading.font}
          onChange={(event) => {
            const font = event.target.value;
            if (isReadingFont(font)) void setReading({ font });
          }}
          className={fieldClass}
        >
          {READING_FONTS.map((font) => (
            <option key={font} value={font}>
              {t(FONT_LABELS[font])}
            </option>
          ))}
        </select>
      </div>

      {SLIDERS.map((preference) => (
        <Slider
          key={preference.key}
          preference={preference}
          value={reading[preference.key]}
        />
      ))}

      <Toggle
        label={t("settings.chunking")}
        checked={reading.chunking}
        onChange={(chunking) => void setReading({ chunking })}
      />
      <Toggle
        label={t("settings.focusEmphasis")}
        checked={reading.focusEmphasis}
        onChange={(focusEmphasis) => void setReading({ focusEmphasis })}
      />

      <button
        type="button"
        onClick={() => void setReading(DEFAULT_SETTINGS.reading)}
        className={`${secondaryButtonClass} self-start`}
      >
        {t("settings.readingReset")}
      </button>

      <section
        aria-labelledby={previewId}
        className="flex flex-col gap-2 border-t pt-3"
      >
        <h3 id={previewId} className="text-sm font-semibold">
          {t("settings.preview")}
        </h3>
        <ReaderText
          text={t("settings.previewText")}
          lang={locale}
          preferences={reading}
        />
      </section>
    </>
  );
}
