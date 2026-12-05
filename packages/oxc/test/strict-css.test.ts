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
  // `<rule>:<line>` for each report, in the order of the lines.
  errors: ReadonlyArray<string>;
}>;

const preamble = `import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

const base = { color: "#000", opacity: 1 } as const;
const facts = Part.facts({ states: { open: true } });
`;

const cases: ReadonlyArray<Case> = [
  {
    // Of `color` the later one is drawn, and TypeScript reports neither line.
    file: "spread-bad.css.ts",
    code: `${preamble}
export const later = Look.make({ ...base, color: "#111" });
export const nested = Look.make({ color: { ...base, rest: "#111" } });
export const frames = Look.keyframes({ from: { ...base }, to: { opacity: 0 } });
export const tokens = Token.vars("ink", { ...base });
export const recipe = Recipe.make(Part.make(facts, {}), {
  base: Look.empty,
  variants: { ...base },
});
export const cast = Look.make({ ...base, color: "#111" } as const);
`,
    errors: [
      "strict-css-no-spread:10",
      "strict-css-no-spread:11",
      "strict-css-no-spread:12",
      "strict-css-no-spread:13",
      "strict-css-no-spread:16",
      "strict-css-no-spread:18",
    ],
  },
  {
    file: "spread-good.css.ts",
    code: `${preamble}
const shared = Look.make(base);

// A look is joined with a look, and a key is replaced by name.
export const joined = Look.merge(shared, Look.make({ display: "grid" }));
export const replaced = Look.replace(shared, Look.make({ color: "#111" }));
// A spread in what another function is given is that function's own.
export const helped = Look.make(Object.assign({}, { ...base }));
// And one in no constructor's argument is plain data.
export const plain = { ...base, color: "#111" };
// The looks of a list are arguments, not a record's keys.
export const all = Look.mergeAll(...[shared]);
`,
    errors: [],
  },
  {
    file: "condition-bad.css.ts",
    code: `${preamble}
export const typed = Look.make({
  color: { rest: "#000", ":hover": "#111" },
  opacity: { rest: 1, "@forced-colors": { rest: 0.5, "[data-open]": 0.75 } },
  rowGap: { rest: "1px", "!:hover": "2px" },
});
export const defaults = Token.vars("space", { gap: { rest: "1px", "@min-width:48rem": "2px" } });
`,
    errors: [
      "strict-css-condition-key:11",
      "strict-css-condition-key:12",
      "strict-css-condition-key:12",
      "strict-css-condition-key:13",
      "strict-css-condition-key:15",
    ],
  },
  {
    file: "condition-good.css.ts",
    code: `${preamble}
const hover = Cond.and(Cond.hover, Cond.hoverable);

export const keyed = Look.make({
  color: { rest: "#000", [hover]: "#111", [facts.states.open]: { rest: "#222", [hover]: "#333" } },
  // A pseudo-element is a key of a look, and a custom property a key of a theme.
  "::before": { color: "#000" },
});
// A text that looks like a condition in no constructor's argument is plain data.
export const table = { ":hover": 1 };
`,
    errors: [],
  },
  {
    // A function named as a constructor that is no import of the package is not read.
    file: "other.ts",
    code: `const Look = { make: <T>(fields: T) => fields };
const base = { color: "#000" };

export const mine = Look.make({ ...base, ":hover": 1 });
`,
    errors: [],
  },
];

const source = fileURLToPath(new URL("../src/strict-css.ts", import.meta.url));

type Diagnostic = Readonly<{
  code: string;
  message: string;
  filename: string;
  labels: ReadonlyArray<Readonly<{ span: Readonly<{ line: number }> }>>;
}>;

await test("the strict-css preset reports a spread and a condition typed as text, by line", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-strict-css-"));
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
    // The cases read these two rules alone: an import a case leaves unused fails none.
    const found = diagnostics
      .filter(({ filename, code }) => filename === join(directory, file) && code.startsWith("kit("))
      .map(
        ({ code, labels }) => `${/^kit\((.+)\)$/.exec(code)?.[1] ?? code}:${labels[0]?.span.line}`,
      )
      .sort();

    assert.deepEqual(found, [...errors].sort(), `${file}: ${output}`);
  }
});
