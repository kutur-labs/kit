// A Vitest config of browser mode that runs each test in Chromium once per variation of the
// audit: light, dark, reduced motion, forced colors in either scheme, narrow and touch.
import * as Audit from "@kutur-kit/strict-css/Audit";
import { strictCss } from "@kutur-kit/strict-css/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [strictCss()],
  // Bundled before the first test, so Vite does not find the audit's page program, loaded when a
  // host layer is built, while a test runs and reload the page under it. The plugin names what
  // a compiled style module imports.
  optimizeDeps: { include: ["@kutur-kit/strict-css/Audit"] },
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
