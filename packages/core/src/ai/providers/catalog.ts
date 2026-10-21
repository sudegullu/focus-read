import type { MessageKey } from "../../i18n";
import type { ProviderId } from "../types";

// Provider metadata only. UI pages import this, so it must not import any adapter or SDK;
// adapters live behind the separate `@focusread/core/providers` entry (background only).

export const NVIDIA_HOST_PERMISSION = "https://integrate.api.nvidia.com/*";
export const NVIDIA_DEFAULT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";

export const GROQ_HOST_PERMISSION = "https://api.groq.com/*";
/** Listed in Groq's docs as a production model and as the replacement for retired free-tier models. */
export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-20b";

export const ANTHROPIC_HOST_PERMISSION = "https://api.anthropic.com/*";
export const ANTHROPIC_DEFAULT_MODEL = "claude-opus-5-5";

export const OPENROUTER_HOST_PERMISSION = "https://openrouter.ai/*";
/**
 * Free (":free") and answers in good Turkish; its reasoning can be switched off
 * (`mandatory: false` in the live model list). Gemma 4 31B was rate-limited upstream.
 */
export const OPENROUTER_DEFAULT_MODEL = "nvidia/nemotron-3.5-super-vl:free";

export const OPENAI_HOST_PERMISSION = "https://api.openai.com/*";
export const GEMINI_HOST_PERMISSION =
  "https://generativelanguage.googleapis.com/*";

export interface ProviderDescriptor {
  id: ProviderId;
  /** Display name; a brand, so not translated. */
  label: string;
  /** Free tier available: shown in settings so users can try FocusRead without paying. */
  free: boolean;
  /** Origin pattern requested as an optional host permission when the user picks this provider. */
  hostPermission: string;
  /** Where users get a key; shown in settings. */
  keyUrl: string;
  /**
   * Used when the user picked no model. Omitted where no current model id could be verified;
   * the user then picks one from the provider's live model list.
   */
  defaultModel?: string;
  /** Curated models offered in settings. Users can also load the provider's full list or enter any id. */
  models: readonly string[];
  /** Privacy or data-use note shown next to the provider in settings. */
  noticeKey?: MessageKey;
}

export const PROVIDERS: Record<ProviderId, ProviderDescriptor> = {
  nvidia: {
    id: "nvidia",
    label: "NVIDIA",
    free: true,
    hostPermission: NVIDIA_HOST_PERMISSION,
    keyUrl: "https://build.nvidia.com/",
    defaultModel: NVIDIA_DEFAULT_MODEL,
    // Only models verified to answer quickly on the free tier (see `bun run smoke --ping`).
    models: [NVIDIA_DEFAULT_MODEL],
  },
  groq: {
    id: "groq",
    label: "Groq",
    free: true,
    hostPermission: GROQ_HOST_PERMISSION,
    keyUrl: "https://console.groq.com/keys",
    defaultModel: GROQ_DEFAULT_MODEL,
    models: [GROQ_DEFAULT_MODEL, "openai/gpt-oss-120b"],
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude",
    free: false,
    hostPermission: ANTHROPIC_HOST_PERMISSION,
    keyUrl: "https://console.anthropic.com/settings/keys",
    defaultModel: ANTHROPIC_DEFAULT_MODEL,
    models: [ANTHROPIC_DEFAULT_MODEL, "claude-sonnet-5-5", "claude-haiku-5-5"],
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    free: false,
    hostPermission: OPENAI_HOST_PERMISSION,
    keyUrl: "https://platform.openai.com/api-keys",
    models: [],
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    free: true,
    hostPermission: GEMINI_HOST_PERMISSION,
    keyUrl: "https://aistudio.google.com/apikey",
    models: [],
    noticeKey: "settings.noticeGeminiFreeTier",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    free: true,
    hostPermission: OPENROUTER_HOST_PERMISSION,
    keyUrl: "https://openrouter.ai/settings/keys",
    defaultModel: OPENROUTER_DEFAULT_MODEL,
    models: [
      OPENROUTER_DEFAULT_MODEL,
      "nvidia/nemotron-3.5-lightning:free",
      "google/gemma-4-31b-it:free",
      "google/gemma-4-26b-a4b-it:free",
    ],
    noticeKey: "settings.noticeOpenRouter",
  },
};

export const DEFAULT_PROVIDER_ID: ProviderId = "nvidia";
