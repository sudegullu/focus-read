import { en, type MessageKey } from "./en";
import { tr } from "./tr";

export type { MessageKey } from "./en";

export const LOCALES = ["en", "tr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { en, tr };

export type MessageParams = Record<string, string | number>;

function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Picks the first supported locale from a preference list such as `navigator.languages`. */
export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split("-")[0] ?? "";
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

/** Returns the message for `key` with `{name}` placeholders replaced from `params`. */
export function translate(
  locale: Locale,
  key: MessageKey,
  params: MessageParams = {},
): string {
  return DICTIONARIES[locale][key].replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => {
      const value = params[name];
      return value === undefined ? placeholder : String(value);
    },
  );
}
