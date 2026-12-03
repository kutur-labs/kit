import { configDefaults, defineConfig } from "vitest/config";

// The package's own preset, so the tests compile the way an app's build does.
import { effectUiStylex } from "./src/mechanism/vite.ts";

export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    // No DOM: these tests render views to HTML, drive Vite and compile fixtures.
    // vitest.browser.config.ts runs test/browser and the README's example in Chromium.
    exclude: [...configDefaults.exclude, "test/browser/**"],
  },
});
