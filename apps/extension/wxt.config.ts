import { PRODUCT_NAME, PROVIDERS } from "@focusread/core";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: PRODUCT_NAME,
    permissions: ["activeTab", "scripting", "storage", "sidePanel"],
    // Provider API origins are requested at runtime, only for the provider the user picks.
    optional_host_permissions: Object.values(PROVIDERS).map(
      (provider) => provider.hostPermission,
    ),
    action: {
      default_title: PRODUCT_NAME,
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
