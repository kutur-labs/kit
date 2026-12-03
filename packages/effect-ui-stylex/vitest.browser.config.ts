import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { variations } from "./src/mechanism/audit.ts";
import { effectUiStylex } from "./src/mechanism/vite.ts";

// Chromium runs the tests that measure computed styles and audit the looks, the audit's own tests
// and the README's example of it: once per variation, as the README tells apps to run their own.
export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["test/browser/**/*.test.ts", "test/app/dialog-audit.ts"],
    // A poll waits out an exit animation, and seven Chromiums on a busy runner have taken more
    // than the default second to end one. The bound only caps a wait: a passing poll returns at
    // once.
    expect: { poll: { timeout: 5000 } },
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
