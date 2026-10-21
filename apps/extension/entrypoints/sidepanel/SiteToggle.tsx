import {
  siteLabel,
  sitePermissionPattern,
  withSiteAllowed,
} from "@focusread/core";
import { useT } from "@focusread/ui";
import { useId, useState } from "react";
import { removeHostPermission, requestHostPermission } from "@/lib/browserApi";
import { updateSettings } from "@/lib/settingsStorage";
import { helpClass } from "@/lib/styles";

/** "Always make this site readable": asks Chrome for access to this one site only. */
export function SiteToggle({
  origin,
  allowed,
}: {
  origin: string;
  allowed: boolean;
}) {
  const t = useT();
  const id = useId();
  const helpId = useId();
  const [denied, setDenied] = useState(false);
  const site = siteLabel(origin);
  const pattern = sitePermissionPattern(origin);

  const onChange = async (checked: boolean) => {
    setDenied(false);
    if (checked) {
      // First await, while the click still counts as a user gesture.
      if (!(await requestHostPermission(pattern))) {
        setDenied(true);
        return;
      }
      await updateSettings((current) => withSiteAllowed(current, origin, true));
      return;
    }
    await updateSettings((current) => withSiteAllowed(current, origin, false));
    await removeHostPermission(pattern);
  };

  return (
    <div className="flex flex-col gap-1 border-t pt-3">
      <div className="flex items-start gap-2">
        <input
          id={id}
          type="checkbox"
          checked={allowed}
          onChange={(event) => void onChange(event.target.checked)}
          aria-describedby={helpId}
          className="mt-1 size-4 accent-primary"
        />
        <label htmlFor={id} className="text-sm font-medium">
          {t("panel.alwaysSite", { site })}
        </label>
      </div>
      <p id={helpId} className={helpClass}>
        {t("panel.alwaysSiteHelp")}
      </p>
      {denied && (
        <p role="alert" className="text-sm text-destructive">
          {t("panel.alwaysSiteDenied", { site })}
        </p>
      )}
    </div>
  );
}
