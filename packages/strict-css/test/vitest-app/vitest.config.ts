// A project that tests with the plugin, as the README sets one up. test/compiler/vitest.test.ts
// runs Vitest here; the package's own run leaves this directory out.
import { defineConfig } from "vitest/config";

import { strictCss } from "../../src/Vite.ts";

export default defineConfig({
  plugins: [strictCss()],
  test: { include: ["*.test.ts"] },
});
