import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { configDefaults, defineConfig } from "vitest/config";

// The preset an app uses, so the tests compile src the way an app's build does.
export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    // No DOM: these tests render views to HTML. vitest.browser.config.ts runs test/browser in
    // Chromium.
    exclude: [...configDefaults.exclude, "test/browser/**"],
  },
});
