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
export const all = Look.merge(...[shared]);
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
    // The preamble is nine lines and the module starts on the eleventh. A text under a name, or
    // in brackets, is the text; a constructor under another name is the constructor.
    file: "aliased-bad.css.ts",
    code: `${preamble}
const hoverKey = ":hover";
const make = Look.make;
const { make: recipe, flag } = Recipe;

export const named = Look.make({ color: { rest: "#000", [hoverKey]: "#111" } });
export const bracketed = Look.make({ color: { rest: "#000", [":hover"]: "#111" } });
export const later = Look.make({ color: { rest: "#000", [lateKey]: "#111" } });
export const aliased = make({ ...base, ":hover": "#111" });
export const destructured = recipe(Part.make(facts, {}), {
  base: Look.empty,
  variants: { on: flag(make({ ...base })) },
});
const lateKey = "@forced-colors" as const;
`,
    errors: [
      "strict-css-condition-key:14",
      "strict-css-condition-key:15",
      "strict-css-condition-key:16",
      "strict-css-no-spread:17",
      "strict-css-condition-key:17",
      "strict-css-no-spread:20",
    ],
  },
  {
    file: "aliased-good.css.ts",
    code: `${preamble}
// A name bound to a condition Cond makes, and a text that is no condition, are keys as before.
const hover = Cond.hover;
const before = "::before";
const make = Look.make;

export const keyed = make({ color: { rest: "#000", [hover]: "#111" }, [before]: { color: "#000" } });
// A function of the module's own that is given a spread is that function's.
const own = <T>(fields: T) => fields;
export const mine = own({ ...base });
`,
    errors: [],
  },
  {
    // A pseudo-element with a name typed as text, written out, in brackets and under a name.
    file: "named-bad.css.ts",
    code: `${preamble}
const hitKey = "::highlight(hit)";

export const highlighted = Look.make({ "::highlight(hit)": { color: "#111" } });
export const parted = Look.make({ ["::part(label)"]: { color: "#111" } });
export const named = Look.make({ [hitKey]: { color: "#111" } });
export const rooted = Look.make({ "::view-transition-old(hero)": { opacity: 0 } });
`,
    errors: [
      "strict-css-condition-key:12",
      "strict-css-condition-key:13",
      "strict-css-condition-key:14",
      "strict-css-condition-key:15",
    ],
  },
  {
    file: "named-good.css.ts",
    code: `${preamble}
import * as Highlight from "@kutur-kit/strict-css/Highlight";
import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";

export const hit = Highlight.make("hit");
const hero = ViewTransition.make("hero");
const old = ViewTransition.pseudoElement(hero, "old");

// Keys the constructors make, and pseudo-elements with no name in them.
export const highlighted = Look.make({ [Highlight.pseudoElement(hit)]: { color: "#111" } });
export const rooted = Look.make({ [old]: { opacity: 0 }, "::view-transition": { zIndex: 1 } });
export const marked = Look.make({ "::scroll-button(inline-start)": { opacity: 0.5 } });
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
