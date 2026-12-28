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
  "docs(dynamic-viewport)",
  "docs(label-in-name)",
  "docs(no-paste-block)",
];

const cases: ReadonlyArray<Case> = [
  {
    file: "apps/docs/src/broken.tsx",
    code: `export const page = <main className="min-h-screen">
      <button aria-hidden="true">Hidden</button>
      <button aria-label="Close">Cancel</button>
      <a href="/" aria-label="Close">Cancel</a>
      <button aria-label="Next page">2</button>
      <button aria-label="Page 12">2</button>
      <button aria-label="Start">Art</button>
      <button aria-label="Download the specification">Download specification</button>
      <button aria-label="Download specification">Specification download</button>
      <button aria-label="Cancel edit">Cancellation</button>
      <button aria-label="Version v20">v2</button>
      <button aria-label="Contact us">Q&A</button>
      <button aria-label="Page 12">②</button>
      <button aria-label="Next page">②</button>
      <button aria-label="Page 12">２</button>
      <button aria-label="Next page">２</button>
      <button aria-label="Page 2">１２</button>
      <button aria-label="Page 2">⑫</button>
      <button aria-label="Version v12">v２</button>
      <button aria-label="Open">Open 1️⃣</button>
      <button aria-label="…">Cancel</button>
      <button aria-label="Delete">🗑️ Remove</button>
      <button aria-label="More info">ℹ️ Help</button>
      <input onPaste={event => event.preventDefault()} />
    </main>;`,
    reported: [...docsRules, ...Array.from({ length: 20 }, () => "docs(label-in-name)")],
  },
  {
    file: "apps/docs/src/valid.tsx",
    code: `export const page = (props) => <main className="min-h-dvh">
      <button aria-label="Cancel edit">Cancel</button>
      <button aria-label="Search the docs">Docs</button>
      <button aria-label="Search the docs">Search…</button>
      <button aria-label="Close">×</button>
      <button aria-label="…">×</button>
      <button aria-label="Close">&times;</button>
      <button aria-label="Close">&#215;</button>
      <button aria-label="Close">X</button>
      <button aria-label="Close">X\u0301</button>
      <button aria-label="Delete">🗑️</button>
      <button aria-label="Next page">Next ➡️</button>
      <button aria-label="Save to disk">Save💾to disk</button>
      <button aria-label="More info">ℹ️ More</button>
      <button aria-label="Go to step 1">1️⃣</button>
      <button aria-label="Page 2 of 12">2</button>
      <button aria-label="Start the art tour">Art tour</button>
      <button aria-label="Monday">Mon</button>
      <button aria-label="System information">Sys info</button>
      <button aria-label="Page 2">②</button>
      <button aria-label="Page 2">２</button>
      <button aria-label="Page 12">⑫</button>
      <button aria-label="Page 2">❷</button>
      <button aria-label="Next page">❷</button>
      <button aria-label="Page 2">⓶</button>
      <button aria-label="Step 1">⑴</button>
      <button aria-label="Half">½</button>
      <button aria-label="10^2">10²</button>
      <button aria-label="1, 2">①②</button>
      <button aria-label="Page ②">Page 2</button>
      <button aria-label="Close">İ</button>
      <button aria-label="Close">E\u0301</button>
      <button aria-label="iptal et">İptal</button>
      <button aria-label="STRASSE">Straße</button>
      <button aria-label="Schließen">Straße</button>
      <button aria-label="Upload a resume">Re\u0301sume\u0301</button>
      <button aria-label="Straße">STRAẞE</button>
      <button aria-label="Next page">Ｎｅｘｔ</button>
      <button aria-label="PDFをダウンロード">PDF</button>
      <button aria-label="Read the documentation">docu\u00ADmentation</button>
      <button aria-label="Open issue 5">№ 5</button>
      <button aria-label="">Cancel</button>
      <button aria-label="   ">Cancel</button>
      <button aria-label="Open">Open i\u20DD</button>
      <button aria-label="Open">Open i\u20E3</button>
      <button aria-label="Submit (save draft)">Save draft</button>
      <button aria-label="Save (draft) now">Save now</button>
      <button aria-label="Save &amp; close">Save close</button>
      <button aria-label="Show the files">Files (all)</button>
      <button aria-label="Terms and conditions">Terms &amp; conditions</button>
      <button aria-label="Page 12">1<b>2</b></button>
      <button aria-label="Close">{props.label}</button>
      <button aria-label="Close" aria-labelledby="cancel">Cancel</button>
      <button {...props} aria-label="Close">Cancel</button>
      <button {...props} aria-label="Close">{props.label}</button>
      <section aria-label="Close">Cancel</section>
      <input onPaste={event => { event.preventDefault(); props.insert(event); }} />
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
