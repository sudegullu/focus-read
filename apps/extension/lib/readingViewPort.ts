import {
  contextTokensFor,
  inputBudget,
  modelFor,
  type PanelToBackgroundMessage,
  panelToBackgroundSchema,
  PROVIDERS,
  runReadingView,
  SERVICE_WORKER_KEEPALIVE_MS,
} from "@focusread/core";
import { createProvider } from "@focusread/core/providers";
import type { Browser } from "wxt/browser";
import { getApiKey } from "./apiKeyStorage";
import { isOwnExtensionTab, runExtraction } from "./browserApi";
import { getSettings } from "./settingsStorage";
import { summaryStore } from "./summaryCacheStore";

/** Tab id passed when the article text comes with the request; extraction ignores it. */
const NO_TAB = 0;

async function extractWithDiagnostics(tabId: number): Promise<unknown> {
  if (await isOwnExtensionTab(tabId)) return { status: "extension_page" };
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

    void startReadingView(port, message.data, controller.signal)
      .catch(() => {
        // Only reachable if reading settings from storage fails.
        if (!controller.signal.aborted)
          port.postMessage({ type: "error", code: "unknown" });
      })
      .finally(() => clearInterval(keepalive));
  });
}

/**
 * Reads the current provider and model from settings for every request. "generate"
 * extracts the article from a tab; "generateFromText" uses the text the reader page
 * already has, so no tab is touched.
 */
async function startReadingView(
  port: Browser.runtime.Port,
  message: PanelToBackgroundMessage,
  signal: AbortSignal,
): Promise<void> {
  const { locale, readingLevel, bypassCache, startChar } = message;
  const tabId = message.type === "generate" ? message.tabId : NO_TAB;
  const extract =
    message.type === "generate"
      ? extractWithDiagnostics
      : () => Promise.resolve({ status: "ok", article: message.article });

  const settings = await getSettings();
  const provider = createProvider(settings.providerId, {
    fetch: (input, init) => fetch(input, init),
  });
  const model = settings.models[settings.providerId];
  const resolvedModel = modelFor(settings, settings.providerId);
  // Send as much of the article as the user chose, capped by the model's context window.
  const budget = inputBudget(
    settings.inputLength,
    resolvedModel === undefined
      ? undefined
      : contextTokensFor(settings, settings.providerId, resolvedModel),
  );

  await runReadingView(
    { tabId, locale, readingLevel, bypassCache, startChar },
    {
      extract,
      getApiKey: () => getApiKey(provider.id),
      provider,
      ...(model === undefined ? {} : { model }),
      maxInputChars: budget.chars,
      modelRequired: PROVIDERS[settings.providerId].defaultModel === undefined,
      ...(settings.saveSummaries && resolvedModel !== undefined
        ? {
            cache: summaryStore,
            cacheScope: { providerId: provider.id, model: resolvedModel },
          }
        : {}),
      emit: (out) => port.postMessage(out),
      onError: (error) => {
        // Dev builds only: error codes and causes (e.g. "Failed to fetch"), never content.
        if (import.meta.env.DEV)
          console.warn("[FocusRead] generation failed:", error, {
            cause: error instanceof Error ? error.cause : undefined,
          });
      },
    },
    signal,
  );
}
