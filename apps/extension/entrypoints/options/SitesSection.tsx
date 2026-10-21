import {
  type Settings,
  siteLabel,
  sitePermissionPattern,
  withSiteAllowed,
} from "@focusread/core";
import { useT } from "@focusread/ui";
import { removeHostPermission } from "@/lib/browserApi";
import { updateSettings } from "@/lib/settingsStorage";
import { helpClass, secondaryButtonClass } from "@/lib/styles";

async function removeSite(origin: string): Promise<void> {
  await updateSettings((current) => withSiteAllowed(current, origin, false));
  await removeHostPermission(sitePermissionPattern(origin));
}

export function SitesSection({ settings }: { settings: Settings }) {
  const t = useT();

  return (
    <>
      <p className={helpClass}>{t("settings.sitesHelp")}</p>
      {settings.allowedSites.length === 0 ? (
        <p className="text-sm">{t("settings.sitesEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {settings.allowedSites.map((origin) => {
            const site = siteLabel(origin);
            return (
              <li
                key={origin}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-sm break-all">{site}</span>
                <button
                  type="button"
                  onClick={() => void removeSite(origin)}
                  aria-label={t("settings.siteRemove", { site })}
                  className={secondaryButtonClass}
                >
                  {t("settings.remove")}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
