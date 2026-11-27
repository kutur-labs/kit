import { variations } from "@kutur-kit/effect-ui-stylex/testing";
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// Chromium runs the tests that measure computed styles and audit the looks: once per variation the
// core exports, as its README tells apps to run their tests.
export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["test/browser/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      instances: variations.map(({ name, viewport, ...contextOptions }) => ({
        browser: "chromium",
        name,
        viewport,
        provider: playwright({ contextOptions }),
      })),
    },
  },
});
