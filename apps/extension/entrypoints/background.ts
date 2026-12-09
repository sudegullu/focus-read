import { ASK_PAGE_PORT, READING_VIEW_PORT } from "@focusread/core";
import { browser } from "wxt/browser";
import { handleAskPort } from "@/lib/askPort";
import { MAKE_READABLE_COMMAND } from "@/lib/commands";
import { requestGenerate } from "@/lib/pendingGenerate";
import { handleReadingViewPort } from "@/lib/readingViewPort";
import { handleRuntimeRequest } from "@/lib/runtimeHandlers";

export default defineBackground(() => {
  // Handling the click ourselves (instead of openPanelOnActionClick) guarantees the
  // activeTab grant for the current tab, which extraction needs. Chrome persists the
  // panel behavior across updates, so reset it explicitly: while it is true,
  // action.onClicked never fires and activeTab is not granted.
  void browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });

  browser.action.onClicked.addListener((tab) => {
    void browser.sidePanel.open({ windowId: tab.windowId });
  });

  // Like a toolbar click, a shortcut grants activeTab for the current tab.
  browser.commands.onCommand.addListener((command, tab) => {
    if (command !== MAKE_READABLE_COMMAND || tab?.id === undefined) return;
    // open() must run first, while the shortcut still counts as a user gesture.
    void browser.sidePanel.open({ windowId: tab.windowId });
    void requestGenerate(tab.id);
  });

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) =>
    handleRuntimeRequest(message, sendResponse),
  );

  browser.runtime.onConnect.addListener((port) => {
    if (port.name === READING_VIEW_PORT) handleReadingViewPort(port);
    if (port.name === ASK_PAGE_PORT) handleAskPort(port);
  });
});
