import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { variations } from "./src/testing.ts";
import { ui } from "./src/vite.ts";

// Chromium runs the tests that measure computed styles and audit the looks: once per variation,
// as the README tells apps to run their own.
export default defineConfig({
  plugins: [ui()],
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
