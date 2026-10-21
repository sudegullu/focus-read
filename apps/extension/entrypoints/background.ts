import { READING_VIEW_PORT } from "@focusread/core";
import { browser } from "wxt/browser";
import { handleReadingViewPort } from "@/lib/readingViewPort";
import { handleRuntimeRequest } from "@/lib/runtimeMessages";

export default defineBackground(() => {
  // Handling the click ourselves (instead of openPanelOnActionClick) guarantees the
  // activeTab grant for the current tab, which extraction needs. Chrome persists the
  // panel behavior across updates, so reset it explicitly: while it is true,
  // action.onClicked never fires and activeTab is not granted.
  void browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });

  browser.action.onClicked.addListener((tab) => {
    void browser.sidePanel.open({ windowId: tab.windowId });
  });

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) =>
    handleRuntimeRequest(message, sendResponse),
  );

  browser.runtime.onConnect.addListener((port) => {
    if (port.name === READING_VIEW_PORT) handleReadingViewPort(port);
  });
});
