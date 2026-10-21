import { siteOrigin, sitePermissionPattern } from "@focusread/core";
import { useEffect, useRef } from "react";
import {
  type ActiveTab,
  getActiveTab,
  hasHostPermission,
  watchActiveTab,
} from "@/lib/browserApi";
import {
  takePendingGenerate,
  watchPendingGenerate,
} from "@/lib/pendingGenerate";

/**
 * Starts a reading view without a button press in the two cases the user opted into:
 * the "make readable" shortcut, and allow-listed sites while the panel is open.
 */
export function useAutoGenerate(
  generate: () => Promise<void>,
  allowedSites: readonly string[],
): void {
  // Refs keep the long-lived listeners below pointed at the latest values.
  const generateRef = useRef(generate);
  const sitesRef = useRef(allowedSites);
  useEffect(() => {
    generateRef.current = generate;
    sitesRef.current = allowedSites;
  });

  useEffect(() => {
    const runPending = () => {
      void takePendingGenerate().then((tabId) => {
        if (tabId !== undefined) void generateRef.current();
      });
    };
    runPending();
    return watchPendingGenerate(runPending);
  }, []);

  useEffect(() => {
    // The same page is never summarized twice in a row by these events.
    let lastKey: string | undefined;

    const consider = async (tab: ActiveTab) => {
      const origin = siteOrigin(tab.url);
      if (origin === undefined || !sitesRef.current.includes(origin)) return;
      const key = `${String(tab.id)}|${tab.url ?? ""}`;
      if (key === lastKey) return;
      // The user may have revoked the site permission in Chrome since adding it.
      if (!(await hasHostPermission(sitePermissionPattern(origin)))) return;
      lastKey = key;
      void generateRef.current();
    };

    void getActiveTab().then((tab) => {
      if (tab) void consider(tab);
    });
    return watchActiveTab((tab) => void consider(tab));
  }, []);
}
