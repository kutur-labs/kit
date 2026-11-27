import { variations } from "@kutur-kit/effect-ui-stylex/testing";
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// The README's Vitest browser mode: effectUiStylex() alone, and each of the core's variations as
// a Chromium instance, running the core README's audit of its dialog and one of the theme's.
export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["src/core/dialog-audit.ts", "src/themed/project-audit.ts"],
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
