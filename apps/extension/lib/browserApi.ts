import { browser } from "wxt/browser";

const EXTRACT_SCRIPT_PATH = "/extract.js";

export async function getActiveTabId(): Promise<number | undefined> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab?.id;
}

/** Runs the extraction content script in `tabId` and returns its (unvalidated) result. */
export async function runExtraction(tabId: number): Promise<unknown> {
  const [injection] = await browser.scripting.executeScript({
    target: { tabId },
    files: [EXTRACT_SCRIPT_PATH],
  });
  return injection?.result;
}

export function openSettings(): Promise<void> {
  return browser.runtime.openOptionsPage();
}

/** Must be called directly from a user gesture (click/submit handler), before any other await. */
export function requestHostPermission(origin: string): Promise<boolean> {
  return browser.permissions.request({ origins: [origin] });
}
