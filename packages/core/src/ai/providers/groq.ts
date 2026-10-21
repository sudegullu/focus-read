import type { AIProvider, ProviderDeps } from "../types";
import { GROQ_DEFAULT_MODEL } from "./catalog";
import { createOpenAICompatibleProvider } from "./openaiCompatible";

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

/** Groq (console.groq.com). Free tier, very fast, OpenAI-compatible API. */
export function createGroqProvider(deps: ProviderDeps): AIProvider {
  return createOpenAICompatibleProvider(
    { id: "groq", baseUrl: GROQ_BASE_URL, defaultModel: GROQ_DEFAULT_MODEL },
    deps,
  );
}
