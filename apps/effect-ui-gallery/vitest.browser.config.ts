import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { effectUi } from "@kutur-kit/effect-ui/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// The modules of effect that the app, the tests and the two workspace packages they draw with
// import, read off their sources. Vite bundles each before the first test runs: one it finds
// while a test loads is bundled then, and the page reloads under the test.
const sources = [
  "src",
  "test/ssr",
  "../../packages/effect-ui/src",
  "../../packages/strict-css/src",
];

const imported = [
  ...new Set(
    sources.flatMap((directory) =>
      readdirSync(path.join(import.meta.dirname, directory), { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".ts"))
        .flatMap((file) =>
          Array.from(
            readFileSync(path.join(import.meta.dirname, directory, file), "utf8").matchAll(
              /from "((?:effect|@effect\/vitest)(?:\/[^"]*)?)"/g,
            ),
            ([, name = ""]) => name,
          ),
        ),
    ),
  ),
].sort();

// Chromium runs the tests itself, for a real DOM: Effect UI's `ssr` renders and hydrates the
// app's source, which effectUi() compiles as it does for the build.
export default defineConfig({
  plugins: [effectUi()],
  optimizeDeps: { include: imported },
  test: {
    include: ["test/ssr/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
    },
  },
});
