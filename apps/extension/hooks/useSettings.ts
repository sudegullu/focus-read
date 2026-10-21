import type { Settings } from "@focusread/core";
import { useEffect, useState } from "react";
import { getSettings, watchSettings } from "@/lib/settingsStorage";

/** Current settings, kept live across extension pages; `undefined` while loading. */
export function useSettings(): Settings | undefined {
  const [settings, setSettings] = useState<Settings | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void getSettings().then((loaded) => {
      if (active) setSettings(loaded);
    });
    const unwatch = watchSettings(setSettings);
    return () => {
      active = false;
      unwatch();
    };
  }, []);

  return settings;
}
