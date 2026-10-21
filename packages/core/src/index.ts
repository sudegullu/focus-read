export { PRODUCT_NAME } from "./brand";
export * from "./constants";

export {
  AI_ERROR_CODES,
  type AIErrorCode,
  AIProviderError,
  isAbortError,
} from "./ai/errors";
export type {
  AIProvider,
  GenerationOptions,
  KeyValidationResult,
  ProviderDeps,
  ProviderId,
  ReadingViewInput,
} from "./ai/types";
export { PROVIDER_IDS } from "./ai/types";
export {
  type ReadingViewChunk,
  type SectionChunk,
  readingViewChunkSchema,
} from "./ai/schemas/readingViewChunk";
export { PROMPT_VERSION } from "./ai/prompts/v2";
export {
  DEFAULT_PROVIDER_ID,
  type ProviderDescriptor,
  PROVIDERS,
} from "./ai/providers/registry";
export {
  createNvidiaProvider,
  NVIDIA_BASE_URL,
  NVIDIA_DEFAULT_MODEL,
} from "./ai/providers/nvidia";

export {
  APP_ERROR_CODES,
  type AppErrorCode,
  type BackgroundToPanelMessage,
  backgroundToPanelSchema,
  type PanelToBackgroundMessage,
  panelToBackgroundSchema,
  keyValidationResultSchema,
  READING_VIEW_PORT,
  type RuntimeRequest,
  runtimeRequestSchema,
} from "./messaging/messages";

export {
  DEFAULT_SETTINGS,
  LOCALE_SETTINGS,
  type LocaleSetting,
  modelFor,
  modelIdSchema,
  parseSettings,
  resolveLocale,
  type Settings,
  SETTINGS_VERSION,
} from "./settings/settings";

export {
  runReadingView,
  type ReadingViewRequest,
  type ReadingViewSessionDeps,
} from "./session/runReadingView";
export { estimateReadingMinutes } from "./transforms/readingTime";

export {
  DEFAULT_LOCALE,
  detectLocale,
  type Locale,
  LOCALES,
  type MessageKey,
  type MessageParams,
  translate,
} from "./i18n";
