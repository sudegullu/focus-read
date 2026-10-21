import type { AIProvider, ProviderDeps } from "../types";
import { createOpenAICompatibleProvider } from "./openaiCompatible";

export const OPENAI_BASE_URL = "https://api.openai.com/v1";

/** OpenAI's model list also contains embedding, audio, image and moderation models. */
const NON_CHAT_MODEL =
  /embedding|tts|whisper|transcribe|dall-e|image|audio|realtime|moderation|search|computer-use|babbage|davinci|sora/i;

export function isOpenAIChatModel(id: string): boolean {
  return !NON_CHAT_MODEL.test(id);
}

/** OpenAI. No default model: users pick one from their account's live model list. */
export function createOpenAIProvider(deps: ProviderDeps): AIProvider {
  return createOpenAICompatibleProvider(
    {
      id: "openai",
      baseUrl: OPENAI_BASE_URL,
      tokenLimitField: "max_completion_tokens",
      sendTemperature: false,
      isChatModel: isOpenAIChatModel,
    },
    deps,
  );
}
