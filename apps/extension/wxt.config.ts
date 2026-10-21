import { PRODUCT_NAME } from "@focusread/core";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: PRODUCT_NAME,
    permissions: ["sidePanel"],
    action: {
      default_title: PRODUCT_NAME,
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
