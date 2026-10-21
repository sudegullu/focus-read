import type { AIProvider, ProviderDeps, ProviderId } from "../types";
import { createNvidiaProvider, NVIDIA_HOST_PERMISSION } from "./nvidia";

export interface ProviderDescriptor {
  id: ProviderId;
  /** Display name; a brand, so not translated. */
  label: string;
  /** Origin pattern requested as an optional host permission when the user picks this provider. */
  hostPermission: string;
  /** Where users get a key; shown in settings. */
  keyUrl: string;
  create(deps: ProviderDeps): AIProvider;
}

export const PROVIDERS: Record<ProviderId, ProviderDescriptor> = {
  nvidia: {
    id: "nvidia",
    label: "NVIDIA",
    hostPermission: NVIDIA_HOST_PERMISSION,
    keyUrl: "https://build.nvidia.com/",
    create: createNvidiaProvider,
  },
};

export const DEFAULT_PROVIDER_ID: ProviderId = "nvidia";
