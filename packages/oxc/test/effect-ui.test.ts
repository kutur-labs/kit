import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

type Case = Readonly<{
  file: string;
  code: string;
  // The message id of each report.
  errors: ReadonlyArray<"internal" | "file">;
}>;

const cases: ReadonlyArray<Case> = [
  {
    file: "internal-import-bad.ts",
    code: `import { patch } from "effect/ui/internal/vdom";
import type { Listener } from "effect/ui/html/internal/events";
import focus = require("effect/ui/kit/internal/focus");

export * from "effect/ui/kit/internal/floating/position";
export { trap } from "effect/ui/kit/internal/focus";
export type Rect = import("effect/ui/kit/internal/floating/position").Rect;
export const lazy = () => import("effect/ui/internal/vdom");
export const template = () => import(\`effect/ui/internal/vdom\`);
export const required = require("effect/ui/internal");
// An internal directory at any depth.
export { parse } from "effect/ui/html/markdown/internal/parse";
// A file of the package, through its name or by a path into node_modules, on either platform.
export { Dialog } from "effect/dist/ui/kit/Dialog.js";
export { View } from "../node_modules/effect/src/ui/View.ts";
export { Html } from "..\\\\node_modules\\\\effect\\\\dist\\\\ui\\\\html\\\\Html.js";
// Loaders that are no import.
export const actual = vi.importActual("effect/ui/kit/internal/focus");
export const resolved = import.meta.resolve("effect/ui/internal/vdom");
export const every = import.meta.glob("/node_modules/effect/dist/ui/kit/internal/*.js");
export const used = [patch, focus] satisfies ReadonlyArray<Listener>;
`,
    errors: [
      ...Array.from({ length: 12 }, () => "internal" as const),
      ...Array.from({ length: 4 }, () => "file" as const),
    ],
  },
  {
    file: "internal-import-good.ts",
    code: `import { Component } from "effect/ui";
import { Html } from "effect/ui/html/Html";
import { Dialog } from "effect/ui/kit/Dialog";
// Modules that only look like effect/ui's: another package, an app's own directory, a name that
// starts with the word.
import { a } from "@scope/effect/ui/internal/a";
import { b } from "./effect/ui/internal/b";
import { c } from "effect/ui/kit/internals";
import { d } from "side-effect/dist/ui/d";

// A specifier computed at run time names no module the rule can read.
export const lazy = (name: string) => import(name);
export const used = [Component, Html, Dialog, a, b, c, d];
`,
    errors: [],
  },
];

const source = fileURLToPath(new URL("../src/effect-ui.ts", import.meta.url));

type Diagnostic = Readonly<{ code: string; message: string; filename: string }>;

// Each message of the rule starts with the words of its own.
const idOf = (message: string) =>
  message.startsWith("Import the module of effect/ui that exports this") ? "internal" : "file";

await test("the effect-ui preset reports an import of effect/ui's internals and of its files", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-effect-ui-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");

  writeFileSync(config, `import preset from ${JSON.stringify(source)};\nexport default preset;\n`);

  for (const { file, code } of cases) writeFileSync(join(directory, file), code);

  const result = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "json", directory],
    { encoding: "utf8" },
  );

  const output = result.stdout + result.stderr;

  assert.equal(result.status, 1, output);

  // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
  const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

  // A rule that throws leaves its file without the rule's reports, which a case that expects
  // none would pass.
  assert.deepEqual(
    diagnostics.filter(({ message }) => message.startsWith("Error running JS plugin")),
    [],
  );

  for (const { file, errors } of cases) {
    const found = diagnostics
      .filter(
        ({ filename, code }) =>
          filename === join(directory, file) && code === "kit(effect-ui-internal-import)",
      )
      .map(({ message }) => idOf(message))
      .sort();

    assert.deepEqual(found, [...errors].sort(), `${file}: ${output}`);
  }

  const messages = diagnostics.map(({ message }) => message).join("\n");

  assert.match(
    messages,
    /effect exports nothing under an `internal` directory, so effect\/ui\/kit\/internal\/focus is no part of its API/,
  );
  assert.match(messages, /effect\/dist\/ui\/kit\/Dialog\.js names a file of the package/);
});
