import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // No DOM: these tests render views to HTML and read the stylesheet's text.
    // scratchpad/ is ignored by git and holds probes of its own: none of it is the suite.
    exclude: [...configDefaults.exclude, "scratchpad/**", "test/packed/**"],
  },
});
