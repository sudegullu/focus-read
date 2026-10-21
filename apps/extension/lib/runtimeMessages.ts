import {
  type KeyValidationResult,
  keyValidationResultSchema,
  type ModelListResult,
  modelListResultSchema,
  type ProviderId,
  type RuntimeRequest,
  type SummaryCacheStats,
  summaryCacheStatsSchema,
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

/** Stores a ticked/unticked action item with its saved summary. */
export async function requestSetActionItemChecked(
  cacheKey: string,
  index: number,
  checked: boolean,
): Promise<void> {
  const request: RuntimeRequest = {
    type: "setActionItemChecked",
    cacheKey,
    index,
    checked,
  };
  await browser.runtime.sendMessage(request);
}

export async function requestSummaryCacheStats(): Promise<SummaryCacheStats> {
  const request: RuntimeRequest = { type: "summaryCacheStats" };
  const parsed = summaryCacheStatsSchema.safeParse(
    await browser.runtime.sendMessage(request),
  );
  return parsed.success ? parsed.data : { count: 0 };
}

export async function requestClearSummaryCache(): Promise<void> {
  const request: RuntimeRequest = { type: "clearSummaryCache" };
  await browser.runtime.sendMessage(request);
}
