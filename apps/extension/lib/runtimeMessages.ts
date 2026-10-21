import {
  type KeyValidationResult,
  keyValidationResultSchema,
  type ModelListResult,
  modelListResultSchema,
  type ProviderId,
  type RuntimeRequest,
} from "@focusread/core";
import { browser } from "wxt/browser";

export const UNKNOWN_FAILURE = { ok: false, code: "unknown" } as const;

// Extension-page side of runtime requests. The background side is runtimeHandlers.ts,
// kept separate so pages never bundle provider adapters.

/** Asks the background to check a key; provider calls only run in the background. */
export async function requestKeyValidation(
  providerId: ProviderId,
  key: string,
): Promise<KeyValidationResult> {
  const request: RuntimeRequest = { type: "validateKey", providerId, key };
  const parsed = keyValidationResultSchema.safeParse(
    await browser.runtime.sendMessage(request),
  );
  return parsed.success ? parsed.data : UNKNOWN_FAILURE;
}

/** Asks the background for the provider's model list, using the stored key. */
export async function requestModelList(
  providerId: ProviderId,
): Promise<ModelListResult> {
  const request: RuntimeRequest = { type: "listModels", providerId };
  const parsed = modelListResultSchema.safeParse(
    await browser.runtime.sendMessage(request),
  );
  return parsed.success ? parsed.data : UNKNOWN_FAILURE;
}
