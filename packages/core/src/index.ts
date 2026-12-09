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
  ModelInfo,
  ModelListResult,
  ProviderDeps,
  ProviderId,
  ReadingLevel,
  ReadingViewInput,
} from "./ai/types";
export type { AnswerInput } from "./ai/types";
export { PROVIDER_IDS, READING_LEVELS } from "./ai/types";
export {
  type KeyTermChunk,
  type ReadingViewChunk,
  type SectionChunk,
  keyTermChunkSchema,
  readingViewChunkSchema,
  sectionChunkSchema,
} from "./ai/schemas/readingViewChunk";
export {
  type AnswerChunk,
  type AnswerLineChunk,
  answerChunkSchema,
  answerLineChunkSchema,
  notFoundChunkSchema,
} from "./ai/schemas/answerChunk";
export { PROMPT_VERSION } from "./ai/prompts/v4";
export { QA_PROMPT_VERSION } from "./ai/prompts/qaV1";
export { type OutputPlan, outputPlan } from "./ai/outputPlan";
export {
  DEFAULT_PROVIDER_ID,
  type ProviderDescriptor,
  PROVIDERS,
} from "./ai/providers/catalog";
export { NVIDIA_DEFAULT_MODEL } from "./ai/providers/catalog";

export {
  APP_ERROR_CODES,
  articleSchema,
  appErrorCodeSchema,
  type AppErrorCode,
  ASK_PAGE_PORT,
  type AskRequest,
  askRequestSchema,
  type AskResponse,
  askResponseSchema,
  type BackgroundToPanelMessage,
  backgroundToPanelSchema,
  type PanelToBackgroundMessage,
  panelToBackgroundSchema,
  keyValidationResultSchema,
  modelListResultSchema,
  type PassageRef,
  passageRefSchema,
  READING_VIEW_PORT,
  type RuntimeRequest,
  runtimeRequestSchema,
  type SummaryCacheStats,
  summaryCacheStatsSchema,
} from "./messaging/messages";
export {
  type CachedSummary,
  EMPTY_SUMMARY_CACHE,
  insertSummary,
  lookupSummary,
  setActionItemChecked,
  type SummaryCache,
  summaryCacheSchema,
  touchSummary,
} from "./cache/summaryCache";

export {
  DEFAULT_SETTINGS,
  LOCALE_SETTINGS,
  type LocaleSetting,
  contextTokensFor,
  modelFor,
  withModelContext,
  READING_FONTS,
  type ReadingFont,
  type ReadingPreferences,
  modelIdSchema,
  parseSettings,
  resolveLocale,
  type Settings,
  SETTINGS_VERSION,
  withSiteAllowed,
} from "./settings/settings";
export { siteLabel, siteOrigin, sitePermissionPattern } from "./sites/sites";

export { type Passage, selectPassages, splitPassages } from "./retrieval";
export { type AnswerSessionDeps, runAnswer } from "./session/runAnswer";
export {
  runReadingView,
  type ReadingViewRequest,
  type ReadingViewSessionDeps,
  type SummaryStore,
} from "./session/runReadingView";
export { estimateReadingMinutes } from "./transforms/readingTime";
export { type ReadingBlock, textToBlocks } from "./transforms/blocks";
export { chunkParagraph } from "./transforms/chunking";
export {
  type EmphasisSegment,
  focusEmphasis,
} from "./transforms/focusEmphasis";
export { readingProgress } from "./transforms/progress";
export {
  approximateWords,
  contextBudgetChars,
  type InputBudget,
  inputBudget,
  type InputLength,
  INPUT_LENGTHS,
} from "./context/inputBudget";
export {
  focusRect,
  lineHeightPx,
  type Rect,
  rulerRect,
} from "./transforms/overlayGeometry";

export {
  DEFAULT_LOCALE,
  detectLocale,
  type Locale,
  LOCALES,
  type MessageKey,
  type MessageParams,
  translate,
} from "./i18n";
