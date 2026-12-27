import { defineConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";

// Vitest starts the files that took longest first or, where it has no timings, as on a CI runner,
// the largest. The Playwright host's tests take the longest, and each of their files is a few
// lines that call audit-host.ts: they would start last, and one engine would then run for minutes
// beside idle workers. The class is in this file because scripts/mutations.ts copies the config
// without any other module it would import.
class HostsFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]) {
    const sorted = await super.sort(files);
    const isHost = ({ moduleId }: TestSpecification) => moduleId.includes("/built/audit-host-");

    return [...sorted.filter(isHost), ...sorted.filter((file) => !isHost(file))];
  }
}

// Builds of the fixture app, drawn in Chromium, Firefox and WebKit. The tests run in Node: they
// build the app with Vite, serve the output and open it with Playwright, which is the only way
// to load a production build's page as a browser does, with JavaScript on or off.
export default defineConfig({
  test: {
    include: ["test/built/**/*.test.ts"],
    sequence: { sequencer: HostsFirst },
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
