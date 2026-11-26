import { configDefaults, defineConfig } from "vitest/config";

// The package's own helper, so the tests compile src the way an app's build does.
import { effectUiStylex } from "./src/vite.ts";

export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    // No DOM: these tests read views as data. vitest.browser.config.ts runs test/browser and the
    // README's demo in Chromium.
    exclude: [...configDefaults.exclude, ".stryker-tmp/**", "test/browser/**"],
  },
});
