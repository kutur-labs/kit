// A Vitest config with the plugin: a test imports the compiled style modules, and what a build
// refuses of a module or of a look by itself fails the test file that loads the module. Without
// the plugin the same tests run with the style modules as they are written.
import { strictCss } from "@kutur-kit/strict-css/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [strictCss()],
  test: { include: ["src/**/*.test.ts"] },
});
