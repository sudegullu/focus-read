// Background-only entry (`@focusread/core/providers`): adapters and their SDKs.
import type { AIProvider, ProviderDeps, ProviderId } from "../types";
import { createAnthropicProvider } from "./anthropic";
import { createGeminiProvider } from "./gemini";
import { createGroqProvider } from "./groq";
import { createNvidiaProvider } from "./nvidia";
import { createOpenAIProvider } from "./openai";
import { createOpenRouterProvider } from "./openrouter";

export { NVIDIA_BASE_URL } from "./nvidia";

const FACTORIES: Record<ProviderId, (deps: ProviderDeps) => AIProvider> = {
  nvidia: createNvidiaProvider,
  groq: createGroqProvider,
  anthropic: createAnthropicProvider,
  openai: createOpenAIProvider,
  gemini: createGeminiProvider,
  openrouter: createOpenRouterProvider,
};

export function createProvider(id: ProviderId, deps: ProviderDeps): AIProvider {
  return FACTORIES[id](deps);
}
