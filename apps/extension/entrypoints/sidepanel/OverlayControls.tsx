import { type MessageKey } from "@focusread/core";
import { useT } from "@focusread/ui";
import { useEffect, useState } from "react";
import {
  getActiveTabId,
  togglePageOverlay,
  watchActiveTab,
} from "@/lib/browserApi";
import type { OverlayMode, OverlayTool } from "@/lib/overlayProtocol";
import { helpClass, secondaryButtonClass } from "@/lib/styles";

const TOOLS: { tool: OverlayTool; label: MessageKey }[] = [
  { tool: "ruler", label: "panel.ruler" },
  { tool: "focus", label: "panel.focusMode" },
];

/** Reading ruler and focus mode, drawn over the page itself. */
export function OverlayControls() {
  const t = useT();
  const [mode, setMode] = useState<OverlayMode>("off");
  const [failed, setFailed] = useState(false);

  // The overlay belongs to one page; switching tabs or loading a page clears it.
  useEffect(() => watchActiveTab(() => setMode("off")), []);

  const onToggle = async (tool: OverlayTool) => {
    setFailed(false);
    const tabId = await getActiveTabId();
    if (tabId === undefined) return;
    try {
      setMode(await togglePageOverlay(tabId, tool));
    } catch {
      setFailed(true);
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("panel.onPage")}</h3>
      <div className="flex flex-wrap gap-2">
        {TOOLS.map(({ tool, label }) => (
          <button
            key={tool}
            type="button"
            aria-pressed={mode === tool}
            onClick={() => void onToggle(tool)}
            className={`${secondaryButtonClass} aria-pressed:bg-primary aria-pressed:text-primary-foreground`}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <p className={helpClass}>{t("panel.onPageHelp")}</p>
      {failed && (
        <p role="alert" className="text-sm">
          {t("error.page_unsupported")}
        </p>
      )}
    </section>
  );
}
