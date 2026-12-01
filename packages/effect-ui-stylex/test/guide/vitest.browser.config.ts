// Vitest's browser mode with `@vitest/browser-playwright`: each variation is a browser instance,
// so every test runs once in each.

import { variations } from "@kutur-kit/effect-ui-stylex/testing";
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["test/browser/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      instances: variations.map(({ name, viewport, ...contextOptions }) => ({
        browser: "chromium",
        name,
        viewport,
        provider: playwright({ contextOptions }),
      })),
    },
  },
});
