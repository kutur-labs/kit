import { variations } from "@kutur-kit/effect-ui-stylex/testing";
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// The READMEs' Vitest browser mode: effectUiStylex() alone, and each of the audit's variations as
// a Chromium instance, running @kutur-kit/effect-ui-stylex's README audit of an app's own dialog
// and one of the dialog @kutur-kit/effect-ui draws.
export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["src/stylex/dialog-audit.ts", "src/ui/project-audit.ts"],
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
