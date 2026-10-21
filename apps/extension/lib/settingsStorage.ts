import { parseSettings, type Settings } from "@focusread/core";
import { storage } from "wxt/utils/storage";

// Stored as unknown: whatever is on disk is re-validated by parseSettings on every read.
const settingsItem = storage.defineItem<unknown>("local:settings");

export async function getSettings(): Promise<Settings> {
  return parseSettings(await settingsItem.getValue());
}

export async function updateSettings(
  update: (current: Settings) => Settings,
): Promise<void> {
  await settingsItem.setValue(update(await getSettings()));
}

export function watchSettings(
  onChange: (settings: Settings) => void,
): () => void {
  return settingsItem.watch((value) => onChange(parseSettings(value)));
}
