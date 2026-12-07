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

export default defineConfig({
  test: {
    projects: [
      {
        // Node drives Chromium through Playwright against the production build, which
        // global-setup.ts serves, and against the dev server dev.test.ts starts. Nothing in this
        // project compiles a style module, so its files import no module of src/ that draws.
        test: {
          name: "built",
          include: ["test/browser/**/*.test.ts"],
          globalSetup: ["test/browser/global-setup.ts"],
          // `pnpm release` runs this beside the packages' browser suites, eleven browsers at
          // once on one machine, where a page has taken more than 30 seconds to answer its
          // keys. The bound only caps a wait: a passing test ends as soon as it has passed.
          testTimeout: 90_000,
        },
      },
      {
        // Chromium runs the tests itself, for a real DOM: Effect UI's `ssr` renders and hydrates
        // the app's source, which effectUi() compiles as it does for the build.
        plugins: [effectUi()],
        optimizeDeps: { include: imported },
        test: {
          name: "ssr",
          include: ["test/ssr/**/*.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
