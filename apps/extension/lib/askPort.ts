import {
  type AskRequest,
  askRequestSchema,
  runAnswer,
  SERVICE_WORKER_KEEPALIVE_MS,
} from "@focusread/core";
import type { Browser } from "wxt/browser";
import { getApiKey } from "./apiKeyStorage";
import { resolveGeneration } from "./generationSetup";
import { getSettings } from "./settingsStorage";

/**
 * Serves one panel's "Ask this page" connection. A new "ask" cancels the previous question,
 * and closing the panel (port disconnect) cancels any in-flight AI request. Separate from
 * the reading-view port so a question never cancels a summary.
 */
export function handleAskPort(port: Browser.runtime.Port): void {
  let current: AbortController | undefined;

  port.onDisconnect.addListener(() => current?.abort());

  port.onMessage.addListener((raw: unknown) => {
    const request = askRequestSchema.safeParse(raw);
    if (!request.success) return;

    current?.abort();
    const controller = new AbortController();
    current = controller;

    // Port messages count as extension activity and keep the service worker alive.
    const keepalive = setInterval(() => {
      if (!controller.signal.aborted) port.postMessage({ type: "keepalive" });
    }, SERVICE_WORKER_KEEPALIVE_MS);

    void startAnswer(port, request.data, controller.signal)
      .catch(() => {
        // Only reachable if reading settings from storage fails.
        if (!controller.signal.aborted)
          port.postMessage({ type: "error", code: "unknown" });
      })
      .finally(() => clearInterval(keepalive));
  });
}

/** Reads the current provider and model from settings for every question. */
async function startAnswer(
  port: Browser.runtime.Port,
  request: AskRequest,
  signal: AbortSignal,
): Promise<void> {
  const settings = await getSettings();
  const { provider, model, maxInputChars, modelRequired } =
    resolveGeneration(settings);

  await runAnswer(
    request,
    {
      getApiKey: () => getApiKey(provider.id),
      provider,
      ...(model === undefined ? {} : { model }),
      maxInputChars,
      modelRequired,
      emit: (out) => port.postMessage(out),
      onError: (error) => {
        // Dev builds only: error codes and causes (e.g. "Failed to fetch"), never the
        // question, the page or the answer.
        if (import.meta.env.DEV)
          console.warn("[FocusRead] answer failed:", error, {
            cause: error instanceof Error ? error.cause : undefined,
          });
      },
    },
    signal,
  );
}
