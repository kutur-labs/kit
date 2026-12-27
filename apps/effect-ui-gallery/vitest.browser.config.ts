import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { effectUi } from "@kutur-kit/ui/vite";
import { playwright } from "@vitest/browser-playwright";
import { configDefaults, defineConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";

import { parts } from "./test/parts.ts";

// Vitest starts the files that took longest first or, where it has no timings, as on a CI runner,
// the largest. The audits of every page take the longest, and each of their files is a few lines
// that call pages.ts: they would start last, and the other workers would wait for one of them.
const audits = ["pages-", "popups-"];

class AuditsFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]) {
    const sorted = await super.sort(files);

    const place = ({ moduleId }: TestSpecification) => {
      const index = audits.findIndex((prefix) => path.basename(moduleId).startsWith(prefix));

      return index === -1 ? audits.length : index;
    };

    return sorted.sort((a, b) => place(a) - place(b));
  }
}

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
  plugins: [
    {
      // Vitest shuffles files with a sequencer of its own, and only where the config names none.
      // It merges the command line's options into the config before this hook, so a run that asks
      // for shuffled files, as --sequence.shuffle does, keeps that sequencer.
      name: "audits-first",
      config({ test }) {
        const shuffle = test?.sequence?.shuffle;

        if (shuffle === true || (shuffle && shuffle.files)) return undefined;

        return { test: { sequence: { sequencer: AuditsFirst } } };
      },
    },
  ],
  test: {
    // Of the whole run and not of a project, which would start one of its own: a run of both parts
    // serves the build and joins the audits' report once.
    globalSetup: ["test/browser/global-setup.ts"],
    projects: [
      // Node drives Chromium through Playwright against the production build, which
      // global-setup.ts serves, and against the dev server dev.test.ts starts. Nothing in these
      // projects compiles a style module, so their files import no module of src/ that draws.
      //
      // The files share the server and the browser, and each drives pages of its own. The
      // workers are Vitest's default, one fewer than the cores: a file keeps about one core
      // busy between Node and its renderer, and with every file at once beside twelve busy
      // loops on fourteen cores the slowest test took 9 s of its 30.
      ...parts.map(({ name, include, exclude }) => ({
        test: {
          name,
          include,
          exclude: [...configDefaults.exclude, ...exclude],
          testTimeout: 30_000,
          // A poll waits for the page to answer a press or a key, and returns as soon as it
          // has. Vitest caps one at a second, which is a bound on the machine and not on the
          // app: beside the packages' browser suites, eleven browsers on one machine, a page
          // has taken longer to draw a click, and the test failed with nothing wrong. The cap
          // is the test's own, less the time to say which poll it was.
          expect: { poll: { timeout: 25_000 } },
        },
      })),
      {
        // Chromium runs the tests itself, for a real DOM: Effect UI's `ssr` renders and hydrates
        // the app's source, which effectUi() compiles as it does for the build.
        plugins: [effectUi()],
        optimizeDeps: { include: imported },
        test: {
          name: "ssr",
          sequence: { groupOrder: 1 },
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
