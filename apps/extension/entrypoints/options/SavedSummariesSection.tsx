import type { Settings } from "@focusread/core";
import { useT } from "@focusread/ui";
import { useEffect, useId, useState } from "react";
import {
  requestClearSummaryCache,
  requestSummaryCacheStats,
} from "@/lib/runtimeMessages";
import { updateSettings } from "@/lib/settingsStorage";
import { helpClass, secondaryButtonClass } from "@/lib/styles";

export function SavedSummariesSection({ settings }: { settings: Settings }) {
  const t = useT();
  const toggleId = useId();
  const helpId = useId();
  const [count, setCount] = useState<number | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void requestSummaryCacheStats().then((stats) => {
      if (active) setCount(stats.count);
    });
    return () => {
      active = false;
    };
  }, []);

  const onClear = async () => {
    await requestClearSummaryCache();
    setCount(0);
  };

  return (
    <>
      <div className="flex items-start gap-2">
        <input
          id={toggleId}
          type="checkbox"
          checked={settings.saveSummaries}
          onChange={(event) => {
            const saveSummaries = event.target.checked;
            void updateSettings((current) => ({ ...current, saveSummaries }));
          }}
          aria-describedby={helpId}
          className="mt-1 size-4 accent-primary"
        />
        <label htmlFor={toggleId} className="text-sm font-medium">
          {t("settings.saveSummaries")}
        </label>
      </div>
      <p id={helpId} className={helpClass}>
        {t("settings.saveSummariesHelp")}
      </p>
      {count !== undefined && (
        <p className="text-sm" role="status">
          {t("settings.savedCount", { count })}
        </p>
      )}
      <button
        type="button"
        onClick={() => void onClear()}
        disabled={count === 0}
        className={`${secondaryButtonClass} self-start`}
      >
        {t("settings.clearSaved")}
      </button>
    </>
  );
}
