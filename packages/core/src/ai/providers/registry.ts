import type { AIProvider, ProviderDeps, ProviderId } from "../types";
import {
  createNvidiaProvider,
  NVIDIA_DEFAULT_MODEL,
  NVIDIA_HOST_PERMISSION,
} from "./nvidia";

export interface ProviderDescriptor {
  id: ProviderId;
  /** Display name; a brand, so not translated. */
  label: string;
  /** Origin pattern requested as an optional host permission when the user picks this provider. */
  hostPermission: string;
  /** Where users get a key; shown in settings. */
  keyUrl: string;
  defaultModel: string;
  /** Curated, tested models offered in settings. Users can also enter any model id. */
  models: readonly string[];
  create(deps: ProviderDeps): AIProvider;
}

export const PROVIDERS: Record<ProviderId, ProviderDescriptor> = {
  nvidia: {
    id: "nvidia",
    label: "NVIDIA",
    hostPermission: NVIDIA_HOST_PERMISSION,
    keyUrl: "https://build.nvidia.com/",
    defaultModel: NVIDIA_DEFAULT_MODEL,
    // Only models verified to answer quickly on the free tier (see `bun run smoke --ping`).
    models: [NVIDIA_DEFAULT_MODEL],
    create: createNvidiaProvider,
  },
};

export const DEFAULT_PROVIDER_ID: ProviderId = "nvidia";
