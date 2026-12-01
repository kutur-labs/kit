import { configDefaults, defineConfig } from "vitest/config";

// The package's own preset, so the tests compile src the way an app's build does.
import { ui } from "./src/vite.ts";

export default defineConfig({
  plugins: [ui()],
  test: {
    // No DOM: these tests render views to HTML and compile fixtures. vitest.browser.config.ts
    // runs test/browser in Chromium.
    exclude: [...configDefaults.exclude, "test/browser/**"],
  },
});
