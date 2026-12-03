import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// The repository's own config turns the rules for @kutur-kit/effect-ui-stylex on by path. A glob
// that no longer matches after a directory moves switches its rules off without a report, so
// these files stand where the package's and an app's do and each must draw its rule.
const repository = fileURLToPath(new URL("../../../oxlint.config.ts", import.meta.url));

const library = "packages/effect-ui-stylex";

const stylex = `import * as stylex from "@stylexjs/stylex";
`;

type Case = Readonly<{
  file: string;
  code: string;
  // The rules the file must draw, and those it must not.
  reported: ReadonlyArray<string>;
  clean?: ReadonlyArray<string>;
}>;

const cases: ReadonlyArray<Case> = [
  {
    file: `${library}/src/mechanism/vite.ts`,
    code: `import { Dialog } from "effect/ui/kit/Dialog";
import { looks } from "../design/looks.ts";

export const used = [Dialog, looks];
`,
    reported: ["eslint(no-restricted-imports)", "kit(effect-ui-stylex-layers)"],
  },
  {
    file: `${library}/src/testing.ts`,
    code: `import { Component } from "effect/ui/Component";

export const used = Component;
`,
    reported: ["eslint(no-restricted-imports)"],
  },
  {
    // The audit takes types alone, from any module.
    file: `${library}/src/mechanism/audit.ts`,
    code: `import { join } from "node:path";

const root = join("a", "b");

export const audit = () => root;
`,
    reported: ["eslint(no-restricted-imports)", "kit(self-contained-function)"],
  },
  {
    file: `${library}/src/components/dialog.ts`,
    code: `${stylex}import { Component } from "effect/ui";
import { Html } from "effect/ui/html";
import { Dialog } from "effect/ui/kit";

// A look a caller's \`paddingInline\` cannot replace, and a hover style a tap would keep.
export const styles = stylex.create({
  base: { paddingInlineEnd: 4 },
  hovered: { color: { default: "black", ":hover": "red" } },
});
export const used = [Component, Html, Dialog];
`,
    reported: [
      "eslint(no-restricted-imports)",
      "eslint(no-restricted-imports)",
      "eslint(no-restricted-imports)",
      "kit(effect-ui-look-level)",
      "kit(effect-ui-stylex-hover-gate)",
    ],
  },
  {
    // What the files above are reported for, written as the package writes it.
    file: `${library}/src/components/button.ts`,
    code: `${stylex}import type { Html } from "effect/ui/html";
import { Component } from "effect/ui/Component";
import { Button as Base } from "effect/ui/kit/Button";
import { looks } from "../design/looks.ts";

export const styles = stylex.create({ base: { paddingInline: 4 } });
export const used = [Component, Base, looks] satisfies ReadonlyArray<Html.Child | object>;
`,
    reported: [],
    clean: [
      "eslint(no-restricted-imports)",
      "kit(effect-ui-stylex-layers)",
      "kit(effect-ui-look-level)",
      "kit(effect-ui-stylex-hover-gate)",
    ],
  },
  {
    file: "apps/effect-ui-gallery/src/pages/button.ts",
    code: `${stylex}import { trap } from "effect/ui/kit/internal/focus";
import { Button } from "@kutur-kit/effect-ui-stylex/src/components/button.ts";

export const styles = stylex.create({ hovered: { color: { default: "black", ":hover": "red" } } });
export const used = [trap, Button];
`,
    reported: [
      "kit(effect-ui-internal-import)",
      "kit(effect-ui-stylex-subpath)",
      "kit(effect-ui-stylex-hover-gate)",
    ],
  },
];

type Diagnostic = Readonly<{ code: string; message: string; filename: string }>;

await test("the repository's config holds the library's files and an app's to their rules", (context) => {
  // Oxlint names a file by its real path.
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "kit-repository-")));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  // An override's globs are read from the config's directory, so the config is re-exported here.
  writeFileSync(
    join(directory, "oxlint.config.ts"),
    `export { default } from ${JSON.stringify(repository)};\n`,
  );

  for (const { file, code } of cases) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), code);
  }

  // The config names Effect's diagnostics, which Oxlint knows only as effect-tsgo runs it.
  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "effect-tsgo",
      "--tsrs-lint",
      "oxlint",
      "--config",
      join(directory, "oxlint.config.ts"),
      "--format",
      "json",
      directory,
    ],
    { encoding: "utf8" },
  );

  assert.equal(result.status, 1, result.stdout + result.stderr);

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
