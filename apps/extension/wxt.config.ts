import { PROVIDERS } from "@focusread/core";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";
import { MAKE_READABLE_COMMAND, OPEN_PANEL_COMMAND } from "./lib/commands";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    // Name, description and command labels come from public/_locales (EN/TR).
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    permissions: ["activeTab", "scripting", "storage", "sidePanel"],
    optional_host_permissions: [
      // Provider APIs: requested when the user picks that provider.
      ...Object.values(PROVIDERS).map((provider) => provider.hostPermission),
      // Sites the user allow-lists one at a time; nothing is granted at install.
      "https://*/*",
      "http://*/*",
    ],
    action: {
      default_title: "__MSG_extName__",
    },
    commands: {
      [OPEN_PANEL_COMMAND]: {
        suggested_key: { default: "Alt+Shift+R" },
      },
      [MAKE_READABLE_COMMAND]: {
        suggested_key: { default: "Alt+Shift+M" },
        description: "__MSG_commandMakeReadable__",
      },
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
