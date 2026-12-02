import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        // Node drives Chromium through Playwright against the production build, which
        // global-setup.ts serves, and against the dev server dev.test.ts starts. Nothing in this
        // project compiles StyleX, so its files import no module of src/ that defines styles.
        test: {
          name: "built",
          include: ["test/browser/**/*.test.ts"],
          globalSetup: ["test/browser/global-setup.ts"],
          testTimeout: 30_000,
        },
      },
      {
        // Chromium runs the tests itself, for a real DOM: Effect UI's `ssr` renders and hydrates
        // the app's source, which effectUiStylex() compiles as it does for the packages' tests.
        plugins: [effectUiStylex()],
        test: {
          name: "ssr",
          include: ["test/ssr/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
