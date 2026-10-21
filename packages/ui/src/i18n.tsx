import {
  DEFAULT_LOCALE,
  type Locale,
  type MessageKey,
  type MessageParams,
  translate,
} from "@focusread/core";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
} from "react";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** Provides the UI locale and keeps `<html lang>` in sync so screen readers pronounce text correctly. */
export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export type Translate = (key: MessageKey, params?: MessageParams) => string;

export function useT(): Translate {
  const locale = useContext(LocaleContext);
  return useCallback((key, params) => translate(locale, key, params), [locale]);
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}
