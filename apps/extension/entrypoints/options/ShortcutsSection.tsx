import { type MessageKey } from "@focusread/core";
import { useT } from "@focusread/ui";
import { useEffect, useState } from "react";
import {
  getShortcuts,
  openShortcutsPage,
  type ShortcutInfo,
} from "@/lib/browserApi";
import { MAKE_READABLE_COMMAND, OPEN_PANEL_COMMAND } from "@/lib/commands";
import { secondaryButtonClass } from "@/lib/styles";

const COMMAND_LABELS: Record<string, MessageKey> = {
  [OPEN_PANEL_COMMAND]: "settings.shortcutOpenPanel",
  [MAKE_READABLE_COMMAND]: "panel.makeReadable",
};

export function ShortcutsSection() {
  const t = useT();
  const [shortcuts, setShortcuts] = useState<ShortcutInfo[]>([]);

  useEffect(() => {
    let active = true;
    void getShortcuts().then((list) => {
      if (active) setShortcuts(list);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <dl className="flex flex-col gap-2">
        {shortcuts.map(({ name, shortcut }) => {
          const label = COMMAND_LABELS[name];
          if (label === undefined) return null;
          return (
            <div key={name} className="flex items-center justify-between gap-3">
              <dt className="text-sm">{t(label)}</dt>
              <dd>
                <kbd className="rounded border bg-muted px-2 py-0.5 font-mono text-sm">
                  {shortcut ?? t("settings.shortcutNone")}
                </kbd>
              </dd>
            </div>
          );
        })}
      </dl>
      <button
        type="button"
        onClick={() => void openShortcutsPage()}
        className={`${secondaryButtonClass} self-start`}
      >
        {t("settings.shortcutsChange")}
      </button>
    </>
  );
}
