import { z } from "zod";
import { READING_LIMITS } from "../constants";
import { DEFAULT_PROVIDER_ID, PROVIDERS } from "../ai/providers/catalog";
import { PROVIDER_IDS, type ProviderId } from "../ai/types";
import { detectLocale, type Locale, LOCALES } from "../i18n";
import { siteOrigin } from "../sites/sites";

export const SETTINGS_VERSION = 1;

export const LOCALE_SETTINGS = ["auto", ...LOCALES] as const;
export type LocaleSetting = (typeof LOCALE_SETTINGS)[number];

/** Upper bound for user-entered model ids; real ids are far shorter. */
const MAX_MODEL_ID_CHARS = 200;

export const modelIdSchema = z.string().trim().min(1).max(MAX_MODEL_ID_CHARS);

export const READING_FONTS = ["sans", "serif", "mono"] as const;
export type ReadingFont = (typeof READING_FONTS)[number];

function rangedNumber(limits: { min: number; max: number; default: number }) {
  return z
    .number()
    .min(limits.min)
    .max(limits.max)
    .default(limits.default)
    .catch(limits.default);
}

const readingSchema = z.object({
  font: z.enum(READING_FONTS).default("sans").catch("sans"),
  fontSizePx: rangedNumber(READING_LIMITS.fontSizePx),
  lineHeight: rangedNumber(READING_LIMITS.lineHeight),
  letterSpacingEm: rangedNumber(READING_LIMITS.letterSpacingEm),
  maxLineWidthCh: rangedNumber(READING_LIMITS.maxLineWidthCh),
  /** Bold word beginnings (off by default: helps some readers, distracts others). */
  focusEmphasis: z.boolean().default(false).catch(false),
  /** Split long paragraphs into short chunks. */
  chunking: z.boolean().default(true).catch(true),
});

export type ReadingPreferences = z.infer<typeof readingSchema>;

// Every field falls back to its default on its own, so one corrupt value never
// resets the rest and parsing never throws.
const settingsSchema = z.object({
  version: z.literal(SETTINGS_VERSION),
  providerId: z
    .enum(PROVIDER_IDS)
    .default(DEFAULT_PROVIDER_ID)
    .catch(DEFAULT_PROVIDER_ID),
  /** Chosen model per provider; missing means the provider default. */
  models: z
    .partialRecord(z.enum(PROVIDER_IDS), modelIdSchema)
    .default({})
    .catch({}),
  locale: z.enum(LOCALE_SETTINGS).default("auto").catch("auto"),
  /** Sites (origins) whose pages are made readable automatically while the panel is open. */
  allowedSites: z
    .array(z.string())
    .transform((sites) => [
      ...new Set(sites.filter((site) => siteOrigin(site) === site)),
    ])
    .default([])
    .catch([]),
  /** Keep finished summaries on this device so revisiting a page needs no AI call. */
  saveSummaries: z.boolean().default(true).catch(true),
  // prefault parses `{}` through the schema, so every reading field gets its default.
  reading: readingSchema.prefault({}).catch(() => readingSchema.parse({})),
});

export type Settings = z.infer<typeof settingsSchema>;

/**
 * Reads stored settings of any shape. Version 1 is the first version; when the shape
 * changes, add a migration from the stored version here before parsing.
 */
export function parseSettings(raw: unknown): Settings {
  const stored = typeof raw === "object" && raw !== null ? raw : {};
  return settingsSchema.parse({ ...stored, version: SETTINGS_VERSION });
}

export const DEFAULT_SETTINGS: Settings = parseSettings({});

export function resolveLocale(
  setting: LocaleSetting,
  browserLanguages: readonly string[],
): Locale {
  return setting === "auto" ? detectLocale(browserLanguages) : setting;
}

/** The model to use; `undefined` when the provider has no default and none was chosen. */
export function modelFor(
  settings: Settings,
  providerId: ProviderId,
): string | undefined {
  return settings.models[providerId] ?? PROVIDERS[providerId].defaultModel;
}

/** Returns settings with `origin` added to or removed from the allow-list. */
export function withSiteAllowed(
  settings: Settings,
  origin: string,
  allowed: boolean,
): Settings {
  const others = settings.allowedSites.filter((site) => site !== origin);
  return { ...settings, allowedSites: allowed ? [...others, origin] : others };
}
