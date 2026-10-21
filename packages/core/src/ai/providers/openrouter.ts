import type { AIProvider, ProviderDeps } from "../types";
import { OPENROUTER_DEFAULT_MODEL } from "./catalog";
import { createOpenAICompatibleProvider } from "./openaiCompatible";

export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

/**
 * OpenRouter (openrouter.ai): one key for many hosted models, including free ones
 * (ids ending in ":free"). OpenAI-compatible API.
 */
export function createOpenRouterProvider(deps: ProviderDeps): AIProvider {
  return createOpenAICompatibleProvider(
    {
      id: "openrouter",
      baseUrl: OPENROUTER_BASE_URL,
      defaultModel: OPENROUTER_DEFAULT_MODEL,
      // The model list is public, so it cannot prove a key works; key info needs auth.
      validateWith: { getPath: "/key" },
      // Free reasoning models spent 40s+ thinking and sometimes produced nothing.
      // Models with mandatory reasoning reject this; the base then retries without it.
      optionalBody: { reasoning: { enabled: false } },
    },
    deps,
  );
}
