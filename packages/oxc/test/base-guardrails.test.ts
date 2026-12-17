import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

await test("base rejects dynamic Function, javascript URLs, non-error throws and import cycles", (context) => {
  // Oxlint resolves imports by real path, including the macOS symlink from /var to /private/var.
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "kit-base-guardrails-")));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const modulePath = fileURLToPath(new URL("../src/base.ts", import.meta.url));
  writeFileSync(
    config,
    `import preset from ${JSON.stringify(modulePath)};\nexport default preset;\n`,
  );

  const bad = join(directory, "bad.ts");
  writeFileSync(
    bad,
    [
      'export const fn = new Function("return 1");',
      'export const href = "javascript:void(0)";',
      'export const fail = () => { throw "boom"; };',
      'export const reject = () => Promise.reject("boom");',
      "",
    ].join("\n"),
  );

  const cycleA = join(directory, "cycle-a.ts");
  const cycleB = join(directory, "cycle-b.ts");
  writeFileSync(cycleA, 'import { b } from "./cycle-b.ts";\nexport const a = () => b();\n');
  writeFileSync(cycleB, 'import { a } from "./cycle-a.ts";\nexport const b = () => a();\n');

  const result = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "unix", bad, cycleA, cycleB],
    { encoding: "utf8" },
  );

  const output = result.stdout + result.stderr;

  assert.equal(result.status, 1, output);
  assert.match(output, /eslint\(no-new-func\)/);
  assert.match(output, /eslint\(no-script-url\)/);
  assert.match(output, /typescript\(only-throw-error\)/);
  assert.match(output, /typescript\(prefer-promise-reject-errors\)/);
  assert.match(output, /import\(no-cycle\)/);
});

await test("effect warns on classes extending native Error", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-effect-error-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const modulePath = fileURLToPath(new URL("../src/effect.ts", import.meta.url));
  writeFileSync(
    config,
    `import preset from ${JSON.stringify(modulePath)};\nexport default preset;\n`,
  );

  const file = join(directory, "custom-error.ts");
  writeFileSync(file, "export class CustomError extends Error {}\n");

  const result = spawnSync(
    "pnpm",
    ["exec", "effect-tsgo", "--tsrs-lint", "oxlint", "--config", config, "--format", "unix", file],
    { encoding: "utf8" },
  );

  const output = result.stdout + result.stderr;

  assert.match(output, /effecttsgo\(extends-native-error\)/);
});
