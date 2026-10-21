import type { AIProvider, ProviderDeps } from "../types";
import { NVIDIA_DEFAULT_MODEL } from "./catalog";
import { createOpenAICompatibleProvider } from "./openaiCompatible";

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";

/**
 * Nemotron reasons before answering by default. On the free tier that took 90s+ and 30k
 * chars of hidden reasoning without ever producing output; with it off, the full reading
 * view streamed in ~7s. Templates that do not use this flag ignore it.
 */
const NVIDIA_REQUEST_DEFAULTS = {
  chat_template_kwargs: { enable_thinking: false },
};

/** NVIDIA NIM (build.nvidia.com). Free keys, OpenAI-compatible API. */
export function createNvidiaProvider(deps: ProviderDeps): AIProvider {
  return createOpenAICompatibleProvider(
    {
      id: "nvidia",
      baseUrl: NVIDIA_BASE_URL,
      defaultModel: NVIDIA_DEFAULT_MODEL,
      extraBody: NVIDIA_REQUEST_DEFAULTS,
      // NVIDIA's model list is public, so only a real request proves the key works.
      validateWith: "completion",
    },
    deps,
  );
}
