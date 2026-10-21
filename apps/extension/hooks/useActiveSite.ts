import { siteOrigin } from "@focusread/core";
import { useEffect, useState } from "react";
import { getActiveTab, watchActiveTab } from "@/lib/browserApi";

/** Origin of the active tab's page, when FocusRead may see its URL; otherwise undefined. */
export function useActiveSite(): string | undefined {
  const [origin, setOrigin] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void getActiveTab().then((tab) => {
      if (active) setOrigin(siteOrigin(tab?.url));
    });
    const unwatch = watchActiveTab((tab) => setOrigin(siteOrigin(tab.url)));
    return () => {
      active = false;
      unwatch();
    };
  }, []);

  return origin;
}
