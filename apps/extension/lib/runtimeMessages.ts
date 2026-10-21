import {
  type KeyValidationResult,
  keyValidationResultSchema,
  PROVIDERS,
  type ProviderId,
  type RuntimeRequest,
  runtimeRequestSchema,
} from "@focusread/core";
import { browser } from "wxt/browser";

/** Asks the background to check a key; provider calls only run in the background. */
export async function requestKeyValidation(
  providerId: ProviderId,
  key: string,
): Promise<KeyValidationResult> {
  const request: RuntimeRequest = { type: "validateKey", providerId, key };
  const response: unknown = await browser.runtime.sendMessage(request);
  const parsed = keyValidationResultSchema.safeParse(response);
  return parsed.success ? parsed.data : { ok: false, code: "unknown" };
}

/**
 * Background side of runtime requests. Returns true when it will answer asynchronously
 * (the callback form works in every Chromium version, unlike returning a promise).
 */
export function handleRuntimeRequest(
  raw: unknown,
  sendResponse: (response: KeyValidationResult) => void,
): boolean {
  const request = runtimeRequestSchema.safeParse(raw);
  if (!request.success) return false;

  const provider = PROVIDERS[request.data.providerId].create({
    fetch: (input, init) => fetch(input, init),
  });
  provider
    .validateKey(request.data.key)
    .then(sendResponse, () => sendResponse({ ok: false, code: "unknown" }));
  return true;
}
