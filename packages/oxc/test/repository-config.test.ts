import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// The repository's own config turns the rules for @kutur-kit/ui on by path. A glob that
// no longer matches after a directory moves switches its rules off without a report, so these
// files stand where the package's and an app's do and each must draw its rule.
const repository = fileURLToPath(new URL("../../../oxlint.config.ts", import.meta.url));

const library = "packages/effect-ui";

const authoring = `import * as Look from "@kutur-kit/strict-css/Look";
`;

type Case = Readonly<{
  file: string;
  code: string;
  // The rules the file must draw, and those it must not.
  reported: ReadonlyArray<string>;
  clean?: ReadonlyArray<string>;
}>;

const docsRules = [
  "jsx-a11y(no-aria-hidden-on-focusable)",
  "docs(minmax-fr-tracks)",
  "docs(dynamic-viewport)",
  "docs(visible-focus)",
  "docs(reduced-motion-scroll)",
  "docs(label-in-name)",
  "docs(stable-live-region)",
  "docs(no-paste-block)",
];

const cases: ReadonlyArray<Case> = [
  {
    file: "apps/docs/src/broken.tsx",
    code: `export const page = (ready) => <main className="min-h-screen scroll-smooth">
      <Link className="grid sm:grid-cols-[10rem_1fr]">Packages</Link>
      <button aria-hidden="true">Hidden</button>
      <button aria-label="Close" className="focus:outline-none">Cancel</button>
      <input onPaste={event => event.preventDefault()} />
      {ready && <div role="status">Done</div>}
    </main>;`,
    reported: docsRules,
  },
  {
    file: "apps/docs/src/result.tsx",
    code: `export const result = (ready) => <div>{ready && <output>Done</output>}</div>;`,
    reported: ["docs(stable-live-region)"],
  },
  {
    file: "apps/docs/src/valid.tsx",
    code: `export const page = (ready, props) => <main className="min-h-dvh sm:grid-cols-[10rem_minmax(0,1fr)] motion-safe:scroll-smooth">
      <button aria-label="Cancel edit" className="focus:outline-none focus-visible:ring-2">Cancel</button>
      <button {...props} aria-label="Close">{props.label}</button>
      <input onPaste={event => { event.preventDefault(); props.insert(event); }} />
      <div role="status">{ready && "Done"}</div>
    </main>;`,
    reported: [],
    clean: docsRules,
  },
  {
    file: "apps/other/src/page.tsx",
    code: `export const page = <button aria-hidden="true" className="min-h-screen">Hidden</button>;`,
    reported: [],
    clean: docsRules,
  },
  {
    // The preset draws nothing: it takes effect/ui's types alone.
    file: `${library}/src/vite.ts`,
    code: `import { Dialog } from "effect/ui/kit/Dialog";

export const used = Dialog;
`,
    reported: ["eslint(no-restricted-imports)"],
  },
  {
    // The audit's preset is data a test loads, without Effect UI's modules.
    file: `${library}/src/audit.ts`,
    code: `import { Component } from "effect/ui/Component";

export const used = Component;
`,
    reported: ["eslint(no-restricted-imports)"],
  },
  {
    // A component imports effect/ui by module, and its style module follows the preset an app
    // extends.
    file: `${library}/src/components/dialog.css.ts`,
    code: `${authoring}import { Component } from "effect/ui";

const base = { color: "#000" } as const;

export const used = Component;

export const look = Look.make({ ...base, opacity: { rest: 1, ":hover": 0.5 } });
`,
    reported: [
      "eslint(no-restricted-imports)",
      "kit(strict-css-no-spread)",
      "kit(strict-css-condition-key)",
    ],
  },
  {
    file: "apps/effect-ui-gallery/src/pages/button.css.ts",
    code: `${authoring}import { trap } from "effect/ui/kit/internal/focus";

const base = { color: "#000" } as const;

export const used = trap;

export const look = Look.make({ ...base });
`,
    reported: ["kit(effect-ui-internal-import)", "kit(strict-css-no-spread)"],
  },
  {
    // No module of the library goes to a page as source, so no file turns the rule on.
    file: `${library}/src/internal/helper.ts`,
    code: `const root = "a";

export const helper = () => root;
`,
    reported: [],
    clean: ["kit(self-contained-function)"],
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
