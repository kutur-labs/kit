import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const preset = fileURLToPath(new URL("../src/effect-boundaries.ts", import.meta.url));

type Diagnostic = Readonly<{
  code: string;
  message: string;
  filename: string;
}>;

type Case = Readonly<{
  file: string;
  code: string;
  reported: ReadonlyArray<string>;
  clean?: ReadonlyArray<string>;
}>;

const boundaryRules = [
  "kit(glue-only-in-boundary-files)",
  "kit(boundary-file-shape)",
  "eslint(max-lines)",
  "effecttsgo(async-function)",
  "effecttsgo(new-promise)",
  "effecttsgo(global-json)",
  "effecttsgo(process-env)",
];

const cases: ReadonlyArray<Case> = [
  {
    file: "src/core-bad.ts",
    code: [
      'import fs from "node:fs";',
      'import proc from "node:process";',
      'import * as Effect from "effect/Effect";',
      'import { runPromise } from "effect/Effect";',
      'import * as NodeRuntime from "@effect/platform-node/NodeRuntime";',
      "export const used = [fs, proc, runPromise];",
      "export const run = (e: Effect.Effect<number>) => Effect.runSync(e);",
      "export const wrapped = Effect.tryPromise(() => Promise.resolve(1));",
      "export const start = (e: Effect.Effect<void>) => NodeRuntime.runMain(e);",
      "export const asyncFn = async () => 1;",
      "export const made = () => new Promise<number>((r) => r(1));",
      "export const parsed = (s: string) => JSON.parse(s);",
      "export const env = () => process.env.PORT;",
      "export const pid = () => process.pid;",
      "export const fail = () => { throw new Error('x'); };",
      "export const handle = () => { try { return 1; } catch { return 2; } };",
      "export const dyn = () => import('node:path');",
      "export const topAwait = await Promise.resolve(1);",
      "",
    ].join("\n"),
    reported: [
      // foreign (fs), process (node:process), run (runPromise import), run (Effect.runSync),
      // wrap (Effect.tryPromise), runMain (NodeRuntime.runMain), process (process.pid),
      // promise (Promise.resolve x2), throw, try, promise (import()), promise (top-level await)
      "effecttsgo(async-function)",
      "effecttsgo(global-json)",
      "effecttsgo(new-promise)",
      "effecttsgo(process-env)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
      "kit(glue-only-in-boundary-files)",
    ],
  },
  {
    file: "src/core-allowed.ts",
    code: [
      'import { pgTable } from "drizzle-orm/pg-core";',
      "export const table = pgTable;",
      "",
    ].join("\n"),
    reported: [],
    clean: boundaryRules,
  },
  {
    file: "src/core-good.ts",
    code: [
      'import type { Stats } from "node:fs";',
      'import * as Effect from "effect/Effect";',
      "export type FileStats = Stats;",
      "export const add = (a: number, b: number) => Effect.succeed(a + b);",
      "export const shadowed = (Promise: { ok: number }, process: { ok: number }) => [Promise.ok, process.ok];",
      "export const localEffect = (Effect: { runSync: (x: number) => number }) => Effect.runSync(1);",
      "export const fluent = (value: { catch: (n: number) => number }) => value.catch(1);",
      "",
    ].join("\n"),
    reported: [],
    clean: boundaryRules,
  },
  {
    file: "src/host.glue.ts",
    code: [
      "// Node fs provides synchronous reads for the bootstrap layer.",
      'import fs from "node:fs";',
      'import * as Effect from "effect/Effect";',
      "export const read = (path: string) => Effect.tryPromise(() => Promise.resolve(fs.existsSync(path)));",
      "export const parse = async (text: string) => {",
      "  if (!text) throw new Error('empty');",
      "  return JSON.parse(text);",
      "};",
      "",
    ].join("\n"),
    reported: [],
    clean: boundaryRules,
  },
  {
    file: "src/bad.glue.ts",
    code: [
      "// oxlint-disable-next-line no-debugger -- not a rationale",
      'import * as Context from "effect/Context";',
      'import * as NodeRuntime from "@effect/platform-node/NodeRuntime";',
      'import * as Effect from "effect/Effect";',
      'export class MyService extends Context.Service<MyService, { readonly n: number }>()("MyService") {}',
      "export const start = () => NodeRuntime.runMain(Effect.void);",
      ...Array.from({ length: 100 }, (_, i) => `export const v${i} = ${i};`),
      "",
    ].join("\n"),
    reported: [
      "eslint(max-lines)",
      "kit(boundary-file-shape)",
      "kit(boundary-file-shape)",
      "kit(glue-only-in-boundary-files)",
    ],
  },
  {
    file: "src/main.ts",
    code: [
      'import * as Effect from "effect/Effect";',
      'import * as NodeRuntime from "@effect/platform-node/NodeRuntime";',
      "NodeRuntime.runMain(Effect.void);",
      "",
    ].join("\n"),
    reported: [],
    clean: boundaryRules,
  },
];

await test("effect-boundaries separates core Effect code from *.glue.ts files and main.ts", (context) => {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "kit-effect-boundaries-")));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const nodeTypes = fileURLToPath(new URL("../node_modules/@types", import.meta.url));

  writeFileSync(
    join(directory, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: { noEmit: true, types: ["node"], typeRoots: [nodeTypes] },
      include: ["src/**/*.ts"],
    }),
  );

  writeFileSync(
    config,
    [
      `import preset from ${JSON.stringify(preset)};`,
      "export default {",
      "  ...preset,",
      "  overrides: [",
      "    ...(preset.overrides ?? []),",
      "    {",
      '      files: ["src/core-allowed.ts"],',
      '      rules: { "kit/glue-only-in-boundary-files": ["error", { allowImports: ["drizzle-orm/*"] }] },',
      "    },",
      "  ],",
      "};",
      "",
    ].join("\n"),
  );

  for (const { file, code } of cases) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), code);
  }

  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "effect-tsgo",
      "--tsrs-lint",
      "oxlint",
      "--config",
      config,
      "--format",
      "json",
      directory,
    ],
    { encoding: "utf8" },
  );

  const output = result.stdout + result.stderr;

  assert.equal(result.status, 1, output);

  // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
  const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

  assert.deepEqual(
    diagnostics.filter(({ message }) => message.startsWith("Error running JS plugin")),
    [],
  );

  for (const { file, reported, clean = [] } of cases) {
    const found = diagnostics.filter(({ filename }) => filename === join(directory, file));
    const watched = new Set([...reported, ...clean]);

    const shown = JSON.stringify(
      found.map(({ code, message }) => `${code}: ${message}`),
      null,
      2,
    );

    assert.deepEqual(
      found
        .map(({ code }) => code)
        .filter((code) => watched.has(code))
        .sort(),
      [...reported].sort(),
      `${file}: ${shown}`,
    );
  }
});
