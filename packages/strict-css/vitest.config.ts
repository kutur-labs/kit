import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // No DOM: these tests make looks, read the stylesheet's text and build effect/ui elements.
    // vitest.browser.config.ts runs test/browser in Chromium, Firefox and WebKit, and the
    // README's audit example in test/guide/audit.
    // test/built draws builds of the fixture app in the same browsers, and test/vitest-app is a
    // project of its own that test/compiler/vitest.test.ts runs Vitest in.
    // scratchpad/ is ignored by git and holds probes of its own: none of it is the suite.
    // test/.cases holds the copies of the fixture app the compiler's tests build, each removed
    // by the run that made it: a run that was stopped leaves its own, with test files in them.
    exclude: [
      ...configDefaults.exclude,
      "scratchpad/**",
      "test/.cases/**",
      "test/browser/**",
      "test/guide/audit/**",
      "test/built/**",
      "test/packed/**",
      "test/vitest-app/**",
    ],
  },
});
