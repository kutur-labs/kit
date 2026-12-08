import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cases = [
  {
    file: "test/focused.test.ts",
    code: `declare const test: any;
declare const it: any;
declare const describe: any;
declare const ftest: any;

test.only("focused", () => {});
it.effect.only("focused effect", () => {});
it.layer("layer").only("focused layer", () => {});
test.only.each([1, 2])("focused each", () => {});
describe.only("focused suite", () => {});
ftest("focused alias", () => {});
test("focused node option", { only: true }, () => {});
`,
    errors: 7,
  },
  {
    file: "test/skipped.spec.ts",
    code: `declare const test: any;
declare const it: any;
declare const describe: any;
declare const xit: any;

test.skip("skipped", () => {});
it.effect.skip("skipped effect", () => {});
it.todo("todo test");
describe.skip("skipped suite", () => {});
xit("skipped alias", () => {});
test("skipped node option", { skip: "waiting on fix" }, () => {});
test("todo node option", { todo: true }, () => {});
`,
    errors: 7,
  },
  {
    file: "test/allowed.test.ts",
    code: `declare const test: any;
declare const it: any;
declare const describe: any;
declare const enabled: boolean;

test("plain", () => {});
it.effect("effect", () => {});
it.skipIf(enabled)("conditional skip", () => {});
describe("suite", () => {
  test("not skipped", { skip: false, only: false, todo: false }, () => {});
});
`,
    errors: 0,
  },
  {
    file: "src/non-test.ts",
    code: `const test = { only: () => 1, skip: () => 2 };

export const values = [test.only(), test.skip()];
`,
    errors: 0,
  },
];

await test("base rejects focused and skipped tests in test files only", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-skipped-tests-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const modulePath = fileURLToPath(new URL("../src/base.ts", import.meta.url));
  writeFileSync(
    config,
    `import preset from ${JSON.stringify(modulePath)};\nexport default preset;\n`,
  );

  const files = cases.map(({ file, code }) => {
    const path = join(directory, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, code);

    return path;
  });

  const result = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "unix", ...files],
    { encoding: "utf8" },
  );

  const output = result.stdout + result.stderr;

  for (const { file, errors } of cases) {
    const diagnostics = output
      .split("\n")
      .filter(
        (line) =>
          line.startsWith(join(directory, file)) &&
          line.includes("kit(no-skipped-or-focused-tests)"),
      );

    assert.equal(diagnostics.length, errors, `${file}: ${output}`);
  }
});
