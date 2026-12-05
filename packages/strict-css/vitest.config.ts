import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // No DOM: these tests make looks, read the stylesheet's text and build effect/ui elements.
    // vitest.browser.config.ts runs test/browser in Chromium, Firefox and WebKit.
    // test/built draws builds of the fixture app in the same browsers, and test/vitest-app is a
    // project of its own that test/compiler/vitest.test.ts runs Vitest in.
    // scratchpad/ is ignored by git and holds probes of its own: none of it is the suite.
    exclude: [
      ...configDefaults.exclude,
      "scratchpad/**",
      "test/browser/**",
      "test/built/**",
      "test/packed/**",
      "test/vitest-app/**",
    ],
  },
});
