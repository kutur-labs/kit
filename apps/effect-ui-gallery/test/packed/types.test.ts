import { join } from "node:path";

import { expect, inject, it } from "vitest";

import { run } from "../run.ts";

const consumer = inject("consumer");

const tsrs = join(consumer, "node_modules/tsrs/bin/tsrs");

// A plain strict tsconfig, with no Effect plugin: the READMEs' examples, the app's tests and its
// configs, vitest.browser.config.ts with the audit's variations as Playwright contexts among them.
it("type-checks the app against the packed declarations", async () => {
  const { code, output } = await run(process.execPath, [tsrs, "-p", "tsconfig.json"], consumer);

  expect(code, output).toBe(0);
});

// `skipLibCheck` also skips an error inside a package's own declarations, such as an import that
// no longer resolves, which types what it names `any`. setup.ts writes a test that imports every
// module of the components, so this compiles every declaration both packages ship. Other packages'
// declarations fail here, without the Node types they assume, so only the two packages' count.
it("ships declarations that compile on their own, in every module of both packages", async () => {
  const { output } = await run(
    process.execPath,
    [tsrs, "-p", "tsconfig.json", "--skipLibCheck", "false"],
    consumer,
  );

  const errors = output.split("\n").filter((line) => line.includes("error TS"));

  expect(errors.filter((line) => line.includes("@kutur-kit"))).toEqual([
    expect.stringMatching(/^src\/unresolved\.d\.ts\(\d+,\d+\): error TS2307: /),
  ]);
});
