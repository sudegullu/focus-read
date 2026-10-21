import { type RuntimeRequest, runtimeRequestSchema } from "@focusread/core";
import { createProvider } from "@focusread/core/providers";
import { getApiKey } from "./apiKeyStorage";
import { UNKNOWN_FAILURE } from "./runtimeMessages";

async function answer(request: RuntimeRequest): Promise<unknown> {
  const provider = createProvider(request.providerId, {
    fetch: (input, init) => fetch(input, init),
  });
  switch (request.type) {
    case "validateKey":
      return provider.validateKey(request.key);
    case "listModels": {
      const key = await getApiKey(request.providerId);
      return key
        ? provider.listModels(key)
        : { ok: false, code: "invalid_key" };
    }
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
