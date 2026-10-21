import {
  DEFAULT_PROVIDER_ID,
  panelToBackgroundSchema,
  PROVIDERS,
  runReadingView,
  SERVICE_WORKER_KEEPALIVE_MS,
} from "@focusread/core";
import type { Browser } from "wxt/browser";
import { getApiKey } from "./apiKeyStorage";
import { runExtraction } from "./browserApi";

const provider = PROVIDERS[DEFAULT_PROVIDER_ID].create({
  fetch: (input, init) => fetch(input, init),
});

async function extractWithDiagnostics(tabId: number): Promise<unknown> {
  try {
    return await runExtraction(tabId);
  } catch (error) {
    // Dev builds only. Chrome's message names the failure (e.g. missing permission),
    // never page content.
    if (import.meta.env.DEV)
      console.warn("[FocusRead] extraction failed:", error);
    throw error;
  }
}

/**
 * Serves one side panel connection. A new "generate" request cancels the previous one,
 * and closing the panel (port disconnect) cancels any in-flight AI request.
 */
export function handleReadingViewPort(port: Browser.runtime.Port): void {
  let current: AbortController | undefined;

  port.onDisconnect.addListener(() => current?.abort());

  port.onMessage.addListener((raw: unknown) => {
    const message = panelToBackgroundSchema.safeParse(raw);
    if (!message.success) return;

    current?.abort();
    const controller = new AbortController();
    current = controller;

    // Port messages count as extension activity and keep the service worker alive.
    const keepalive = setInterval(() => {
      if (!controller.signal.aborted) port.postMessage({ type: "keepalive" });
    }, SERVICE_WORKER_KEEPALIVE_MS);

    void runReadingView(
      message.data.tabId,
      {
        extract: extractWithDiagnostics,
        getApiKey: () => getApiKey(provider.id),
        provider,
        emit: (out) => port.postMessage(out),
        onError: (error) => {
          // Dev builds only: error codes and causes (e.g. "Failed to fetch"), never content.
          if (import.meta.env.DEV)
            console.warn("[FocusRead] generation failed:", error, {
              cause: error instanceof Error ? error.cause : undefined,
            });
        },
      },
      controller.signal,
    ).finally(() => clearInterval(keepalive));
  });
}
