// Vitest's browser mode with `@vitest/browser-playwright`: each variation of the audit is a
// browser instance, so every test runs once in each.

import { effectUi } from "@kutur-kit/effect-ui/vite";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [effectUi()],
  // Bundled before the first test, so Vite does not find the audit's page program, loaded when a
  // host layer is built, while a test runs and reload the page under it. effectUi() names what
  // the package's components and a compiled style module import.
  optimizeDeps: { include: ["@kutur-kit/strict-css/Audit"] },
  test: {
    include: ["test/browser/**/*.test.ts"],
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
