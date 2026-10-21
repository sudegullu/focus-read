import {
  DEFAULT_LOCALE,
  type Locale,
  type MessageKey,
  type MessageParams,
  translate,
} from "@focusread/core";
import { createContext, type ReactNode, useCallback, useContext } from "react";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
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
