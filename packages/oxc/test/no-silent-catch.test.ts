import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cases = [
  {
    name: "silent.ts",
    code: `export const run = async (task: Promise<void>) => {
  await task.catch(() => {});
  await task.catch(function () {});
  await task.then(
    () => 1,
    () => {},
  );
};
`,
    rule: "kit(no-silent-catch)",
    errors: 3,
  },
  {
    name: "empty-catch-block.ts",
    code: `export const run = (fn: () => void) => {
  try {
    fn();
  } catch {}
};
`,
    rule: "eslint(no-empty)",
    errors: 1,
  },
  {
    name: "handled.ts",
    code: `export const run = async (task: Promise<string>, report: (err: unknown) => void) => {
  const fallback = await task.catch(() => undefined);
  await task.catch((err: unknown) => {
    report(err);
  });

  return fallback;
};
`,
    rule: "kit(no-silent-catch)",
    errors: 0,
  },
];

await test("base rejects empty catch blocks and empty promise rejection handlers", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-silent-catch-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const modulePath = fileURLToPath(new URL("../src/base.ts", import.meta.url));
  writeFileSync(
    config,
    `import preset from ${JSON.stringify(modulePath)};\nexport default preset;\n`,
  );

  const files = cases.map(({ name, code }) => {
    const file = join(directory, name);
    writeFileSync(file, code);

    return file;
  });

  const result = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "unix", ...files],
    { encoding: "utf8" },
  );

  const output = result.stdout + result.stderr;

  for (const { name, rule, errors } of cases) {
    const diagnostics = output
      .split("\n")
      .filter((line) => line.startsWith(join(directory, name)) && line.includes(rule));

    assert.equal(diagnostics.length, errors, `${name}: ${output}`);
  }
});
