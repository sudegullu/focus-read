import type { ReadingPreferences } from "@focusread/core";
import { useT } from "@focusread/ui";
import { useId } from "react";
import { ReaderText } from "@/components/ReaderText";
import { headingClass } from "@/components/summary";
import { secondaryButtonClass } from "@/lib/styles";

/**
 * The original article text, collapsible so it does not push the summary out of reach.
 * When there is no summary it is the main content and always shown.
 */
export function FullTextSection({
  text,
  lang,
  preferences,
  collapsed,
  collapsible,
  onToggle,
}: {
  text: string;
  lang: string | undefined;
  preferences: ReadingPreferences;
  collapsed: boolean;
  collapsible: boolean;
  onToggle: (collapsed: boolean) => void;
}) {
  const t = useT();
  const headingId = useId();
  const contentId = useId();
  const hidden = collapsible && collapsed;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 id={headingId} className={headingClass}>
          {t("panel.fullText")}
        </h3>
        {collapsible && (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-controls={contentId}
            onClick={() => onToggle(!collapsed)}
            className={secondaryButtonClass}
          >
            {t(collapsed ? "panel.showFullText" : "panel.hideFullText")}
          </button>
        )}
      </div>
      <div id={contentId} hidden={hidden}>
        {!hidden && (
          <ReaderText text={text} lang={lang} preferences={preferences} />
        )}
      </div>
    </section>
  );
}
