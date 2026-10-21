// Background-only entry (`@focusread/core/providers`): adapters and their SDKs.
import type { AIProvider, ProviderDeps, ProviderId } from "../types";
import { createAnthropicProvider } from "./anthropic";
import { createGroqProvider } from "./groq";
import { createNvidiaProvider } from "./nvidia";

export { NVIDIA_BASE_URL } from "./nvidia";

const FACTORIES: Record<ProviderId, (deps: ProviderDeps) => AIProvider> = {
  nvidia: createNvidiaProvider,
  groq: createGroqProvider,
  anthropic: createAnthropicProvider,
};

export function createProvider(id: ProviderId, deps: ProviderDeps): AIProvider {
  return FACTORIES[id](deps);
}
