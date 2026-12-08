import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const preset = (name: string) => fileURLToPath(new URL(`../src/${name}.ts`, import.meta.url));

const lint = (source: string) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-app-"));

  try {
    const config = join(directory, "oxlint.config.ts");
    writeFileSync(
      config,
      [
        `import base from ${JSON.stringify(preset("base"))};`,
        `import app from ${JSON.stringify(preset("app"))};`,
        "export default { extends: [base, app] };",
        "",
      ].join("\n"),
    );
    const file = join(directory, "source.ts");
    writeFileSync(file, source);

    const result = spawnSync(
      "pnpm",
      ["exec", "oxlint", "--config", config, "--format", "unix", file],
      { encoding: "utf8" },
    );

    return { status: result.status, output: result.stdout + result.stderr };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

await test("app accepts as const and satisfies", () => {
  const { status, output } = lint(
    [
      'export const sizes = ["sm", "md"] as const;',
      "export const limit = { max: 3 } satisfies { readonly max: number };",
      "",
    ].join("\n"),
  );

  assert.equal(status, 0, output);
});

await test("app reports an as assertion", () => {
  const { status, output } = lint(
    "export const parse = (text: string) => JSON.parse(text) as { readonly id: string };\n",
  );

  assert.equal(status, 1, output);
  assert.match(output, /typescript\(consistent-type-assertions\)/);
});

await test("app reports an angle-bracket assertion", () => {
  const { status, output } = lint(
    "export const widen = (value: string) => <string | number>value;\n",
  );

  assert.equal(status, 1, output);
  assert.match(output, /typescript\(consistent-type-assertions\)/);
});

// `/base` allows this comment, so the report shows that `/app`, extended after it, replaces the
// options of the rule.
await test("app reports @ts-expect-error with a description", () => {
  const { status, output } = lint(
    [
      "// @ts-expect-error the number is not a string, which this line shows",
      "export const count: string = 1;",
      "",
    ].join("\n"),
  );

  assert.equal(status, 1, output);
  assert.match(output, /typescript\(ban-ts-comment\)/);
});

await test("app reports process.env, sync fs calls and unbounded concurrency", () => {
  const { status, output } = lint(
    [
      'import { readFileSync } from "node:fs";',
      'export const read = () => readFileSync(process.env.CONFIG_PATH ?? "config.json", "utf8");',
      "export const fetchAll = (ids: ReadonlyArray<string>, load: (id: string) => Promise<string>) =>",
      "  Promise.all(ids.map((id) => load(id)));",
      "export const effectAll = (run: (opts: { readonly concurrency: string }) => void) =>",
      '  run({ concurrency: "unbounded" });',
      "",
    ].join("\n"),
  );

  assert.equal(status, 1, output);
  assert.match(output, /node\(no-process-env\)/);
  assert.match(output, /node\(no-sync\)/);
  assert.match(
    output,
    /Unbounded concurrency in `Promise\.all.*\[Error\/kit\(no-unbounded-concurrency\)\]/,
  );
  assert.match(output, /`concurrency: "unbounded"`.*\[Error\/kit\(no-unbounded-concurrency\)\]/);
});

await test("app accepts fixed Promise.all tuples and bounded concurrency", () => {
  const { status, output } = lint(
    [
      "export const pair = (a: Promise<number>, b: Promise<string>) => Promise.all([a, b]);",
      "export const bounded = (run: (opts: { readonly concurrency: number }) => void) =>",
      "  run({ concurrency: 10 });",
      "",
    ].join("\n"),
  );

  assert.equal(status, 0, output);
});
