import { join } from "node:path";

import { expect, inject, it } from "vitest";

import { run } from "../run.ts";

const consumer = inject("consumer");

// A plain strict tsconfig, with no Effect plugin: the READMEs' examples, the app's tests and its
// configs, vitest.browser.config.ts with the core's variations as Playwright contexts among them.
it("type-checks the app against the packed declarations", async () => {
  const { code, output } = await run(
    process.execPath,
    [join(consumer, "node_modules/tsrs/bin/tsrs"), "-p", "tsconfig.json"],
    consumer,
  );

  expect(code, output).toBe(0);
});
