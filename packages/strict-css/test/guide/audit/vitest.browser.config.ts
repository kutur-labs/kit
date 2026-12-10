// A Vitest config of browser mode that runs each test in Chromium once per variation of the
// audit: light, dark, reduced motion, forced colors in either scheme, narrow and touch.
import * as Audit from "@kutur-kit/strict-css/Audit";
import { strictCss } from "@kutur-kit/strict-css/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [strictCss()],
  // Bundled before the first test, so Vite finds none of them while a test runs and reloads the
  // page under it: the audit's page program, loaded when a host layer is built, and the module
  // a compiled style module imports.
  optimizeDeps: { include: ["@kutur-kit/strict-css/Audit", "@kutur-kit/strict-css/Drawing"] },
  test: {
    include: ["**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      instances: Audit.variations.map(({ name, context: { viewport, ...contextOptions } }) => ({
        browser: "chromium",
        name,
        viewport,
        provider: playwright({ contextOptions }),
      })),
    },
  },
});
