import { browser, type Browser } from "wxt/browser";
import { SHORTCUTS_PAGE_URL } from "./commands";
import { z } from "zod";
import {
  OVERLAY_CONTROLLER_KEY,
  OVERLAY_MODES,
  type OverlayMode,
  type OverlayTool,
} from "./overlayProtocol";

const overlayModeSchema = z.enum(OVERLAY_MODES);

const EXTRACT_SCRIPT_PATH = "/extract.js";
const OVERLAY_SCRIPT_PATH = "/overlay.js";

export interface ActiveTab {
  id: number;
  windowId: number;
  /** Only known when FocusRead may access the page (activeTab or a site permission). */
  url: string | undefined;
}

export async function getActiveTab(): Promise<ActiveTab | undefined> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab?.id === undefined
    ? undefined
    : { id: tab.id, windowId: tab.windowId, url: tab.url };
}

export async function getActiveTabId(): Promise<number | undefined> {
  return (await getActiveTab())?.id;
}

export async function getCurrentWindowId(): Promise<number | undefined> {
  return (await browser.windows.getCurrent()).id;
}

/**
 * Calls `onChange` with the active tab of the panel's window whenever the user switches
 * tabs or the active tab finishes loading. Returns an unsubscribe function.
 */
export function watchActiveTab(onChange: (tab: ActiveTab) => void): () => void {
  let windowId: number | undefined;
  void getCurrentWindowId().then((id) => {
    windowId = id;
  });

  const report = (tab: Browser.tabs.Tab) => {
    if (!tab.active || tab.id === undefined || tab.windowId !== windowId)
      return;
    onChange({ id: tab.id, windowId: tab.windowId, url: tab.url });
  };
  const onUpdated = (
    _tabId: number,
    change: Browser.tabs.OnUpdatedInfo,
    tab: Browser.tabs.Tab,
  ) => {
    if (change.status === "complete") report(tab);
  };
  const onActivated = ({ tabId }: Browser.tabs.OnActivatedInfo) => {
    void browser.tabs.get(tabId).then(report);
  };

  browser.tabs.onUpdated.addListener(onUpdated);
  browser.tabs.onActivated.addListener(onActivated);
  return () => {
    browser.tabs.onUpdated.removeListener(onUpdated);
    browser.tabs.onActivated.removeListener(onActivated);
  };
}

/**
 * True when `tabId` shows one of FocusRead's own pages (such as the reader page). Chrome
 * refuses scripts there, so extraction would fail with a misleading error.
 */
export async function isOwnExtensionTab(tabId: number): Promise<boolean> {
  const contexts = await browser.runtime.getContexts({ contextTypes: ["TAB"] });
  return contexts.some((context) => context.tabId === tabId);
}

/** Runs the extraction content script in `tabId` and returns its (unvalidated) result. */
export async function runExtraction(tabId: number): Promise<unknown> {
  const [injection] = await browser.scripting.executeScript({
    target: { tabId },
    files: [EXTRACT_SCRIPT_PATH],
  });
  return injection?.result;
}

/**
 * Runs in the page's isolated world. Serialized by Chrome, so it must not use anything
 * from outside its own body; the controller's name is passed in as an argument.
 */
function toggleOverlayInPage(controllerKey: string, tool: string): unknown {
  const scope = globalThis as unknown as Record<
    string,
    { toggle?: (tool: string) => unknown } | undefined
  >;
  return scope[controllerKey]?.toggle?.(tool);
}

/** Turns the reading ruler or focus mode on (or off, if already on) in `tabId`. */
export async function togglePageOverlay(
  tabId: number,
  tool: OverlayTool,
): Promise<OverlayMode> {
  await browser.scripting.executeScript({
    target: { tabId },
    files: [OVERLAY_SCRIPT_PATH],
  });
  const [injection] = await browser.scripting.executeScript({
    target: { tabId },
    func: toggleOverlayInPage,
    args: [OVERLAY_CONTROLLER_KEY, tool],
  });
  const mode = overlayModeSchema.safeParse(injection?.result);
  return mode.success ? mode.data : "off";
}

export function openSettings(): Promise<void> {
  return browser.runtime.openOptionsPage();
}

export async function openShortcutsPage(): Promise<void> {
  await browser.tabs.create({ url: SHORTCUTS_PAGE_URL });
}

export interface ShortcutInfo {
  name: string;
  shortcut: string | undefined;
}

export async function getShortcuts(): Promise<ShortcutInfo[]> {
  const commands = await browser.commands.getAll();
  return commands.flatMap((command) =>
    command.name === undefined
      ? []
      : [{ name: command.name, shortcut: command.shortcut || undefined }],
  );
}

/** Must be called directly from a user gesture (click/submit handler), before any other await. */
export function requestHostPermission(origin: string): Promise<boolean> {
  return browser.permissions.request({ origins: [origin] });
}

export function hasHostPermission(origin: string): Promise<boolean> {
  return browser.permissions.contains({ origins: [origin] });
}

export function removeHostPermission(origin: string): Promise<boolean> {
  return browser.permissions.remove({ origins: [origin] });
}
