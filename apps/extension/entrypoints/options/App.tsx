import {
  LOCALE_SETTINGS,
  type LocaleSetting,
  PRODUCT_NAME,
  PROVIDER_IDS,
  type ProviderId,
  PROVIDERS,
  resolveLocale,
  type Settings,
} from "@focusread/core";
import { I18nProvider, useT } from "@focusread/ui";
import { type ReactNode, useId } from "react";
import { useSettings } from "@/hooks/useSettings";
import { updateSettings } from "@/lib/settingsStorage";
import { fieldClass, helpClass, labelClass } from "@/lib/styles";
import { KeySection } from "./KeySection";
import { InputLengthSection } from "./InputLengthSection";
import { ModelSection } from "./ModelSection";
import { ReadingSection } from "./ReadingSection";
import { SavedSummariesSection } from "./SavedSummariesSection";
import { ShortcutsSection } from "./ShortcutsSection";
import { SitesSection } from "./SitesSection";

/** Language names are shown in their own language, so they are not translated. */
const LANGUAGE_NAMES: Record<Exclude<LocaleSetting, "auto">, string> = {
  en: "English",
  tr: "Türkçe",
};

function isLocaleSetting(value: string): value is LocaleSetting {
  return (LOCALE_SETTINGS as readonly string[]).includes(value);
}

function isProviderId(value: string): value is ProviderId {
  return (PROVIDER_IDS as readonly string[]).includes(value);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const t = useT();
  const languageId = useId();
  const providerId = useId();
  const providerHelpId = useId();
  const provider = PROVIDERS[settings.providerId];

  return (
    <>
      <Section title={t("settings.language")}>
        <label htmlFor={languageId} className="sr-only">
          {t("settings.language")}
        </label>
        <select
          id={languageId}
          value={settings.locale}
          onChange={(event) => {
            const locale = event.target.value;
            if (isLocaleSetting(locale))
              void updateSettings((current) => ({ ...current, locale }));
          }}
          className={fieldClass}
        >
          {LOCALE_SETTINGS.map((locale) => (
            <option key={locale} value={locale}>
              {locale === "auto"
                ? t("settings.languageAuto")
                : LANGUAGE_NAMES[locale]}
            </option>
          ))}
        </select>
      </Section>

      <Section title={t("settings.provider")}>
        <label htmlFor={providerId} className={labelClass}>
          {t("settings.provider")}
        </label>
        <select
          id={providerId}
          value={settings.providerId}
          aria-describedby={providerHelpId}
          onChange={(event) => {
            const next = event.target.value;
            if (isProviderId(next))
              void updateSettings((current) => ({
                ...current,
                providerId: next,
              }));
          }}
          className={fieldClass}
        >
          {PROVIDER_IDS.map((id) => (
            <option key={id} value={id}>
              {PROVIDERS[id].free
                ? t("settings.providerFree", { provider: PROVIDERS[id].label })
                : PROVIDERS[id].label}
            </option>
          ))}
        </select>
        <p id={providerHelpId} className={helpClass}>
          {t("settings.providerHelp")}
        </p>
        {provider.noticeKey && (
          <p className="rounded-md bg-muted px-3 py-2 text-sm">
            {t(provider.noticeKey)}
          </p>
        )}
        {/* Keyed so per-provider form state resets when the provider changes. */}
        <KeySection key={`key-${provider.id}`} provider={provider} />
        <ModelSection
          key={`model-${provider.id}`}
          provider={provider}
          settings={settings}
        />
        <InputLengthSection provider={provider} settings={settings} />
      </Section>

      <Section title={t("settings.reading")}>
        <ReadingSection settings={settings} />
      </Section>

      <Section title={t("settings.savedSummaries")}>
        <SavedSummariesSection settings={settings} />
      </Section>

      <Section title={t("settings.sites")}>
        <SitesSection settings={settings} />
      </Section>

      <Section title={t("settings.shortcuts")}>
        <ShortcutsSection />
      </Section>
    </>
  );
}

export function App() {
  const settings = useSettings();
  if (settings === undefined) return null;

  return (
    <I18nProvider locale={resolveLocale(settings.locale, navigator.languages)}>
      <Page settings={settings} />
    </I18nProvider>
  );
}

function Page({ settings }: { settings: Settings }) {
  const t = useT();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold">
        {t("settings.title", { product: PRODUCT_NAME })}
      </h1>
      <SettingsForm settings={settings} />
    </main>
  );
}
