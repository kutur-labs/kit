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

export const joined = Look.merge(shared, Look.make({ display: "grid" }));
export const replaced = Look.replace(shared, Look.make({ color: "#111" }));
export const helped = Look.make(Object.assign({}, { ...base }));
export const plain = { ...base, color: "#111" };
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
  "::before": { color: "#000" },
});
export const table = { ":hover": 1 };
`,
    errors: [],
  },
  {
    file: "aliased-bad.css.ts",
    code: `${preamble}
const make = Look.make;
const { make: recipe, flag } = Recipe;

export const bracketed = Look.make({ color: { rest: "#000", [":hover"]: "#111" } });
export const aliased = make({ ...base, ":hover": "#111" });
export const destructured = recipe(Part.make(facts, {}), {
  base: Look.empty,
  variants: { on: flag(make({ ...base })) },
});
`,
    errors: [
      "strict-css-condition-key:13",
      "strict-css-no-spread:14",
      "strict-css-condition-key:14",
      "strict-css-no-spread:17",
    ],
  },
  {
    file: "aliased-good.css.ts",
    code: `${preamble}
const hover = Cond.hover;
const before = "::before";
const make = Look.make;

export const keyed = make({ color: { rest: "#000", [hover]: "#111" }, [before]: { color: "#000" } });
const own = <T>(fields: T) => fields;
export const mine = own({ ...base });
`,
    errors: [],
  },
  {
    file: "combinator-bad.css.ts",
    code: `${preamble}
const row = Cond.mark("row");
export const joined = Look.make({ color: { rest: "#000", [Cond.and("~style(row:--tone.ink=#00000)", Cond.focus)]: "#111" } });
export const negated = Cond.not("~style(row:--other.ink=#000000)");
export const placed = Cond.within(row, "[aria-selected=bogus]");
export const kin = Cond.beside(row, ":hover");
export const asked = Cond.supportsSelector(":lang(1en)");
export const curried = Cond.and(Cond.focus)("!!:hover");
`,
    errors: [
      "strict-css-condition-key:11",
      "strict-css-condition-key:12",
      "strict-css-condition-key:13",
      "strict-css-condition-key:14",
      "strict-css-condition-key:15",
      "strict-css-condition-key:16",
    ],
  },
  {
    file: "combinator-good.css.ts",
    code: `${preamble}
import { and, within } from "@kutur-kit/strict-css/Cond";

const row = Cond.mark("row");
const hover = Cond.hover;
export const joined = and(hover, Cond.hoverable, facts.states.open);
export const placed = [within(row), within(row, Cond.focus), Cond.has(row, hover)];
export const negated = [Cond.not(hover), Cond.and(Cond.focus)(hover)];
export const at = (when: typeof Cond.hover) => Cond.and(when, Cond.hoverable);
`,
    errors: [],
  },
  {
    file: "when-bad.css.ts",
    code: `${preamble}
import * as Css from "@kutur-kit/strict-css/Css";
import { when } from "@kutur-kit/strict-css/Css";

export const asked = Css.when([["@supports:display:grid", "1px"]], "2px");
export const owned = when([["style(--tone=loud)", "1px"], [Cond.dark, "3px"]], "2px");
`,
    errors: ["strict-css-condition-key:13", "strict-css-condition-key:14"],
  },
  {
    file: "when-good.css.ts",
    code: `${preamble}
import * as Css from "@kutur-kit/strict-css/Css";

const tone = Token.vars("tone", { n: 1 });
const wide = Cond.minWidth("48rem");
export const asked = Css.when([[Cond.supports("display", "grid"), "1px"], [wide, "3px"]], "2px");
export const owned = Css.when([[Cond.ownToken(tone.n, 2), "1px"]], "2px");
export const negated = Css.when([[Cond.not(Cond.dark), "1px"]], "2px");
`,
    errors: [],
  },
  {
    file: "named-bad.css.ts",
    code: `${preamble}
export const highlighted = Look.make({ "::highlight(hit)": { color: "#111" } });
export const parted = Look.make({ ["::part(label)"]: { color: "#111" } });
export const rooted = Look.make({ "::view-transition-old(hero)": { opacity: 0 } });
`,
    errors: [
      "strict-css-condition-key:10",
      "strict-css-condition-key:11",
      "strict-css-condition-key:12",
    ],
  },
  {
    file: "named-good.css.ts",
    code: `${preamble}
import * as Highlight from "@kutur-kit/strict-css/Highlight";
import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";

export const hit = Highlight.make("hit");
const hero = ViewTransition.make("hero", { group: { animationName: "none" } });
const old = ViewTransition.pseudoElement(hero, "old");

export const highlighted = Look.make({ [Highlight.pseudoElement(hit)]: { color: "#111" } });
export const rooted = Look.make({ [old]: { opacity: 0 }, "::view-transition": { zIndex: 1 } });
export const marked = Look.make({ "::scroll-button(inline-start)": { opacity: 0.5 } });
`,
    errors: [],
  },
  {
    file: "other.ts",
    code: `const Look = { make: <T>(fields: T) => fields };
const base = { color: "#000" };

export const mine = Look.make({ ...base, ":hover": 1 });
`,
    errors: [],
  },
  {
    file: "looks.css.ts",
    code: `import * as other from "./other.css.ts";
export const card = other;
export type Card = typeof card;
export default card;
`,
    errors: [],
  },
  {
    file: "namespace-bad.ts",
    code: `import * as looks from "./looks.css.ts";
import * as queried from "@/styles/page.css.ts?v=2";
export * as named from "./looks.css.ts";
export const used = [looks, queried];
`,
    errors: [
      "strict-css-namespace-import:1",
      "strict-css-namespace-import:2",
      "strict-css-namespace-import:3",
    ],
  },
  {
    file: "namespace-good.ts",
    code: `import type * as looks from "./looks.css.ts";
import { card } from "./looks.css.ts";
export type * as named from "./looks.css.ts";
export type Card = looks.Card;
export const used = card;
`,
    errors: [],
  },
  ...["d.ts", "d.mts", "d.cts"].map((extension) => ({
    file: `namespace-good.${extension}`,
    code: `import * as looks from "./looks.css.ts";
export * as named from "./looks.css.ts";
export { looks };
`,
    errors: [],
  })),
];

const source = fileURLToPath(new URL("../src/strict-css.ts", import.meta.url));

type Diagnostic = Readonly<{
  code: string;
  message: string;
  filename: string;
  labels: ReadonlyArray<Readonly<{ span: Readonly<{ line: number }> }>>;
}>;

await test("the strict-css preset reports spreads, literal condition keys and namespace imports of style modules", (context) => {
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

  assert.deepEqual(
    diagnostics.filter(({ message }) => message.startsWith("Error running JS plugin")),
    [],
  );

  for (const { file, errors } of cases) {
    const found = diagnostics
      .filter(({ filename, code }) => filename === join(directory, file) && code.startsWith("kit("))
      .map(
        ({ code, labels }) => `${/^kit\((.+)\)$/.exec(code)?.[1] ?? code}:${labels[0]?.span.line}`,
      )
      .sort();

    assert.deepEqual(found, [...errors].sort(), `${file}: ${output}`);
  }
});
