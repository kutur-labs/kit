import path from "node:path";

import { defineConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";

const hostOrder = [
  "audit-popup-firefox.test.ts",
  "audit-host-firefox.test.ts",
  "audit-host-webkit.test.ts",
  "audit-popup-webkit.test.ts",
  "audit-host-chromium.test.ts",
  "audit-popup-chromium.test.ts",
  "audit-focus-firefox.test.ts",
  "audit-focus-webkit.test.ts",
  "audit-focus-chromium.test.ts",
];

// Vitest starts the files that took longest first or, where it has no timings, as on a CI runner,
// the largest. The tests on the Playwright host take the longest, and each of their files is a few
// lines that call audit-host.ts, audit-popup.ts or audit-focus.ts: they would start last, and the
// other workers would wait for the slowest engine. Listing them in the longest-first order measured
// in CI run 52636273980 keeps the slightly larger audit-focus-* files from starting ahead of the
// Firefox and WebKit host and popup suites, which could delay the start of the longest suites when
// no timings are cached. The class is in this file because scripts/mutations.ts copies the config
// alone.
class HostsFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]) {
    const sorted = await super.sort(files);
    const rank = ({ moduleId }: TestSpecification) => hostOrder.indexOf(path.basename(moduleId));

    const hosts = sorted.filter((file) => rank(file) >= 0).sort((a, b) => rank(a) - rank(b));

    return [...hosts, ...sorted.filter((file) => rank(file) < 0)];
  }
}

// Builds of the fixture app, drawn in Chromium, Firefox and WebKit. The tests run in Node: they
// build the app with Vite, serve the output and open it with Playwright, which is the only way
// to load a production build's page as a browser does, with JavaScript on or off.
export default defineConfig({
  plugins: [
    {
      // Vitest shuffles files with a sequencer of its own, and only where the config names none.
      // It merges the command line's options into the config before this hook, so a run that asks
      // for shuffled files, as --sequence.shuffle does, keeps that sequencer.
      name: "hosts-first",
      config({ test }) {
        const shuffle = test?.sequence?.shuffle;

        if (shuffle === true || (shuffle && shuffle.files)) return undefined;

        return { test: { sequence: { sequencer: HostsFirst } } };
      },
    },
  ],
  test: {
    include: ["test/built/**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
