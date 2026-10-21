import type { ProviderId } from "@focusread/core";
import { useEffect, useState } from "react";
import { getApiKey, watchApiKey } from "@/lib/apiKeyStorage";

/** `undefined` while loading, then whether a key is stored. Never exposes the key itself. */
export function useHasApiKey(providerId: ProviderId): boolean | undefined {
  const [hasKey, setHasKey] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void getApiKey(providerId).then((key) => {
      if (active) setHasKey(key !== undefined && key !== "");
    });
    const unwatch = watchApiKey(providerId, (key) =>
      setHasKey(key !== undefined && key !== ""),
    );
    return () => {
      active = false;
      unwatch();
    };
  }, [providerId]);

  return hasKey;
}
