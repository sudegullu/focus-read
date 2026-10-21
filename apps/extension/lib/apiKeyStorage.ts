import type { ProviderId } from "@focusread/core";
import { storage } from "wxt/utils/storage";

// API keys live in storage.local only: never sync, never logged.
function apiKeyItem(providerId: ProviderId) {
  return storage.defineItem<string>(`local:apiKey:${providerId}`);
}

export async function getApiKey(
  providerId: ProviderId,
): Promise<string | undefined> {
  return (await apiKeyItem(providerId).getValue()) ?? undefined;
}

export async function setApiKey(
  providerId: ProviderId,
  key: string,
): Promise<void> {
  await apiKeyItem(providerId).setValue(key);
}

export async function removeApiKey(providerId: ProviderId): Promise<void> {
  await apiKeyItem(providerId).removeValue();
}

export function watchApiKey(
  providerId: ProviderId,
  onChange: (key: string | undefined) => void,
): () => void {
  return apiKeyItem(providerId).watch((key) => onChange(key ?? undefined));
}
