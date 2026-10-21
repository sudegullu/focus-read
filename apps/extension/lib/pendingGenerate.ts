import { storage } from "wxt/utils/storage";

// Set by the background when the "make readable" shortcut is pressed; the side panel
// picks it up whether it was already open or is just opening. Session storage: cleared
// when the browser closes, never synced.
const pendingItem = storage.defineItem<number>("session:pendingGenerateTabId");

export async function requestGenerate(tabId: number): Promise<void> {
  await pendingItem.setValue(tabId);
}

/** Returns the pending tab id (if any) and clears it, so each request runs once. */
export async function takePendingGenerate(): Promise<number | undefined> {
  const tabId = await pendingItem.getValue();
  if (tabId === null) return undefined;
  await pendingItem.removeValue();
  return tabId;
}

export function watchPendingGenerate(onRequest: () => void): () => void {
  return pendingItem.watch((tabId) => {
    if (tabId !== null) onRequest();
  });
}
