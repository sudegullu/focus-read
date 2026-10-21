import { type RuntimeRequest, runtimeRequestSchema } from "@focusread/core";
import { createProvider } from "@focusread/core/providers";
import { getApiKey } from "./apiKeyStorage";
import { UNKNOWN_FAILURE } from "./runtimeMessages";
import {
  clearSavedSummaries,
  countSavedSummaries,
  setSavedActionItemChecked,
} from "./summaryCacheStore";

const providerDeps = {
  fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init),
};

async function answer(request: RuntimeRequest): Promise<unknown> {
  switch (request.type) {
    case "validateKey":
      return createProvider(request.providerId, providerDeps).validateKey(
        request.key,
      );
    case "listModels": {
      const key = await getApiKey(request.providerId);
      return key
        ? createProvider(request.providerId, providerDeps).listModels(key)
        : { ok: false, code: "invalid_key" };
    }
    case "setActionItemChecked":
      await setSavedActionItemChecked(
        request.cacheKey,
        request.index,
        request.checked,
      );
      return { ok: true };
    case "summaryCacheStats":
      return { count: await countSavedSummaries() };
    case "clearSummaryCache":
      await clearSavedSummaries();
      return { ok: true };
  }
}

/**
 * Background side of runtime requests. Returns true when it will answer asynchronously
 * (the callback form works in every Chromium version, unlike returning a promise).
 */
export function handleRuntimeRequest(
  raw: unknown,
  sendResponse: (response: unknown) => void,
): boolean {
  const request = runtimeRequestSchema.safeParse(raw);
  if (!request.success) return false;

  answer(request.data).then(sendResponse, () => sendResponse(UNKNOWN_FAILURE));
  return true;
}
