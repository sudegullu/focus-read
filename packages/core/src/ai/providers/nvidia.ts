import type { AIProvider, ProviderDeps } from "../types";
import { createOpenAICompatibleProvider } from "./openaiCompatible";

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const NVIDIA_HOST_PERMISSION = "https://integrate.api.nvidia.com/*";
export const NVIDIA_DEFAULT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";

/** NVIDIA NIM (build.nvidia.com). Free keys, OpenAI-compatible API. */
export function createNvidiaProvider(deps: ProviderDeps): AIProvider {
  return createOpenAICompatibleProvider(
    {
      id: "nvidia",
      baseUrl: NVIDIA_BASE_URL,
      defaultModel: NVIDIA_DEFAULT_MODEL,
    },
    deps,
  );
}
