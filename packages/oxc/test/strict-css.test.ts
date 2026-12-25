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
    // Keys a function of the module's own computes, or a record or list it writes holds: the
    // round-1 attack wraps the text in an identity function.
    file: "computed-bad.css.ts",
    code: `${preamble}
const same = <const T extends string>(text: T): T => text;
const table = { open: "[data-open]", hover: Cond.hover } as const;
const list = [":hover"] as const;
const made = same("~within(x)");

export const wrapped = Look.make({ color: { rest: "#000", [same("~within(x)")]: "#111" } });
export const highlight = Look.make({ [same("::highlight(neverMade)")]: { color: "#111" } });
export const read = Look.make({ color: { rest: "#000", [table.open]: "#111", [list[0]]: "#222" } });
export const bound = Look.make({ color: { rest: "#000", [made]: "#111" } });
export const joined = Look.make({ color: { rest: "#000", [":" + "hover"]: "#111" } });
`,
    errors: [
      "strict-css-condition-key:15",
      "strict-css-condition-key:16",
      "strict-css-condition-key:17",
      "strict-css-condition-key:17",
      "strict-css-condition-key:18",
      "strict-css-condition-key:19",
    ],
  },
  {
    file: "computed-good.css.ts",
    code: `${preamble}
import * as Highlight from "@kutur-kit/strict-css/Highlight";
import { minWidth } from "@kutur-kit/strict-css/Cond";

const hit = Highlight.make("hit");
const pseudo = Highlight.pseudoElement;
const table = { hover: Cond.hover } as const;
const wide = minWidth("48rem");

// Keys the package makes, under their own names, other names, or in a record the module writes.
export const keyed = Look.make({
  color: { rest: "#000", [Cond.and(Cond.hover, wide)]: "#111", [table.hover]: "#222" },
  [pseudo(hit)]: { color: "#111" },
  opacity: { rest: 1, [facts.states.open]: 0.5, [minWidth("64rem")]: 0.75 },
});
// A parameter is typed by what it is given.
export const at = (when: typeof Cond.hover) => Look.make({ color: { rest: "#000", [when]: "#111" } });
`,
    errors: [],
  },
  {
    // Round 2: a condition typed as text given to a combinator, which returns a key the rule
    // took. Each text is one the run emitted or refused while the types took it.
    file: "combinator-bad.css.ts",
    code: `${preamble}
import { pipe } from "effect";

const row = Cond.mark("row");
const raw = "~style(row:--tone.ink=#00000)";
const same = <const T extends string>(text: T): T => text;
export const joined = Look.make({ color: { rest: "#000", [Cond.and(raw, Cond.focus)]: "#111" } });
export const negated = Cond.not("~style(row:--other.ink=#000000)");
export const placed = Cond.within(row, "[aria-selected=bogus]");
export const kin = [Cond.beside(row, ":hover"), Cond.has(row, same(":hover"))];
export const asked = Cond.supportsSelector(":lang(1en)");
export const curried = Cond.and(Cond.focus)("!!:hover");
export const piped = pipe("~portrait(nowhere)", Cond.and(Cond.hover));
export const many = Cond.and(Cond.hover, ...[":focus"]);
`,
    errors: [
      "strict-css-condition-key:15",
      "strict-css-condition-key:16",
      "strict-css-condition-key:17",
      "strict-css-condition-key:18",
      "strict-css-condition-key:18",
      "strict-css-condition-key:19",
      "strict-css-condition-key:20",
      "strict-css-condition-key:21",
      "strict-css-condition-key:22",
    ],
  },
  {
    // A test of `Css.when` typed as text: the run refuses an @supports condition no
    // `Cond.supports` made, and holds a token's text to nothing the types know.
    file: "when-bad.css.ts",
    code: `${preamble}
import * as Css from "@kutur-kit/strict-css/Css";
import { when } from "@kutur-kit/strict-css/Css";

const grid = "@supports:display:grid";
const branches = [[Cond.dark, "1px"]] as const;
export const asked = Css.when([[grid, "1px"]], "2px");
export const owned = when([["style(--tone=loud)", "1px"], [Cond.dark, "3px"]], "2px");
export const spread = Css.when([...branches], "2px");
export const listed = Css.when([branches[0]], "2px");
`,
    errors: [
      "strict-css-condition-key:15",
      "strict-css-condition-key:16",
      "strict-css-condition-key:17",
      "strict-css-condition-key:18",
    ],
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
    file: "combinator-good.css.ts",
    code: `${preamble}
import { pipe } from "effect";
import { and, within } from "@kutur-kit/strict-css/Cond";

const row = Cond.mark("row");
const hover = Cond.hover;
const states = { open: facts.states.open } as const;

// Conditions the package makes, under their own names, other names and in a record.
export const joined = and(hover, Cond.hoverable, states.open);
export const placed = [within(row), within(row, Cond.focus), Cond.has(row, hover)];
export const piped = pipe(Cond.active, Cond.and(Cond.hoverable));
export const negated = [Cond.not(hover), Cond.and(Cond.focus)(hover)];
// A parameter is typed by what it is given.
export const at = (when: typeof Cond.hover) => Cond.and(when, Cond.hoverable);
// Text given to a function that is no combinator of Cond is that function's.
export const other = pipe(":hover", (text) => text.length);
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
const hero = ViewTransition.make("hero", { group: { animationName: "none" } });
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
  {
    // The fields an effect/ui builder holds its attributes in, the functions of View that build
    // a node by hand, and View under another name or handed on.
    file: "in-place-bad.ts",
    code: `import { View } from "effect/ui";
import { build as buildNode } from "effect/ui/View";
import * as ui from "effect/ui";

export const copy = View.withFields;
export const built = View.build;
const { toNode, ...rest } = View;
export const attrsOf = (element: { elementAttrs: object }) => element.elementAttrs;
export const keyed = (element: object) => [element["elementProps"], element[\`elementAttrs\`]];
export const record = { elementAttrs: {} };
export class Fields { elementProps = {}; constructor(public elementAttrs = {}) {} }
const VV = View;
export const given = ((module: typeof View) => module)(View);
export { View as Vu } from "effect/ui";
export * as Vm from "effect/ui/View";
export { withFields as again, text } from "effect/ui/View";
export const loaded = import("effect/ui");
export const handed = [ui.View, ui["View"], buildNode, toNode, rest, VV];
`,
    errors: [
      "strict-css-in-place:2",
      "strict-css-in-place:5",
      "strict-css-in-place:6",
      "strict-css-in-place:7",
      "strict-css-in-place:7",
      "strict-css-in-place:8",
      "strict-css-in-place:9",
      "strict-css-in-place:9",
      "strict-css-in-place:10",
      "strict-css-in-place:11",
      "strict-css-in-place:11",
      "strict-css-in-place:12",
      "strict-css-in-place:13",
      "strict-css-in-place:14",
      "strict-css-in-place:15",
      "strict-css-in-place:16",
      "strict-css-in-place:17",
      "strict-css-in-place:18",
      "strict-css-in-place:18",
    ],
  },
  {
    // Reflection and writes in place are any program's JavaScript: outside what the package
    // refuses, and not reported. View read by its members, and named in a type, is View.
    file: "in-place-good.ts",
    code: `import { View } from "effect/ui";

class Lend {
  constructor(target: object) {
    return target;
  }
}
export class Mine extends Lend {
  hooks = [];
  owned = true;
  accessor size = "sm";
  get title() {
    return "t";
  }
}
export const write = (value: object, list: Array<number>, key: string, at: Record<string, number>) => {
  Object.assign(value, { title: "t" });
  Object.defineProperty(value, "title", { value: "t" });
  Reflect.set(value, "title", "t");
  const record: { title?: string } = { title: "t" };
  delete record.title;
  at[key] = 1;
  Array.prototype.push.call(list, 1);
  const g = globalThis;
  return [structuredClone(value), new Proxy(value, {}), g, { hooks: [], owned: false }, import(key)];
};
export const placed = (element: { forward: (step: number) => void }) => element.forward(1);
export const text: typeof View.text = View.text;
export type Built = ReturnType<typeof View.build>;
export const field = { title: "elementAttrs are a word" };
`,
    errors: [],
  },
  {
    // The keys @kutur-kit/strict-css marks its values under, a key computed where it is
    // written, and Symbol or Symbol.for under another name.
    file: "realm-key-bad.ts",
    code: `const mark: unique symbol = Symbol.for("strict-css");
export class Forged extends Array<unknown> { [mark] = 1; }
export const store = Symbol.for(\`@kutur-kit/strict-css/registry/3\`);
export const joined = Symbol.for("strict" + "-css");
const named = "strict-css";
export const held = globalThis.Symbol.for(named);
export const keyed = Symbol["for"]("@kutur-kit/strict-css");
export const lookup = Symbol.for;
const { for: registered } = Symbol;
const S = Symbol;
export const given = [registered, S, ((symbols: SymbolConstructor) => symbols)(Symbol)];
export const spread = Symbol.for(...[named]);
`,
    errors: [
      "strict-css-realm-key:1",
      "strict-css-realm-key:3",
      "strict-css-realm-key:4",
      "strict-css-realm-key:6",
      "strict-css-realm-key:7",
      "strict-css-realm-key:8",
      "strict-css-realm-key:9",
      "strict-css-realm-key:10",
      "strict-css-realm-key:11",
      "strict-css-realm-key:12",
    ],
  },
  {
    // A symbol of another library's key, a symbol of the program's own, Symbol's well-known
    // members and a field named Symbol or for are any program's.
    file: "realm-key-good.ts",
    code: `export const react = Symbol.for("react.element");
export const prefixed = Symbol.for("@kutur-kit/strict-css-other");
export const own = Symbol("strict-css");
export const empty = Symbol.for();
export const text = "strict-css";
export const label = { for: "name", Symbol: 1 };
export const read = (field: { for: string }) => field.for;
export const iterable = { [Symbol.iterator]: () => [][Symbol.iterator]() };
export type Constructor = typeof Symbol;
export const description = Symbol.keyFor(react);
`,
    errors: [],
  },
  {
    // Each is `SC103 BuildOnlyImport` in a build, whatever the module exports.
    file: "namespace-bad.ts",
    code: `import * as looks from "./looks.css.ts";
import * as compiled from "../shared/looks.css.js";
import fallback, * as both from "./looks.css.mts";
import * as aliased from "@/looks.css.ts";
import * as subpath from "#looks.css.ts";
import * as handed from "./looks.css.ts";
export * as named from "./looks.css.ts";
import * as versioned from "./looks.css.ts?v=2";
import * as subpathVersioned from "#looks.css.ts?v=2";
import * as fragment from "./looks.css.ts#card";
import * as rawish from "./looks.css.ts?rawish";
export * as namedVersion from "./looks.css.ts?v=2#card";

export { handed };
export const card = String(looks.card);
export const all = { compiled, fallback, both, aliased, subpath };
export const queried = { versioned, subpathVersioned, fragment, rawish };
`,
    errors: [
      "strict-css-namespace-import:1",
      "strict-css-namespace-import:2",
      "strict-css-namespace-import:3",
      "strict-css-namespace-import:4",
      "strict-css-namespace-import:5",
      "strict-css-namespace-import:6",
      "strict-css-namespace-import:7",
      "strict-css-namespace-import:8",
      "strict-css-namespace-import:9",
      "strict-css-namespace-import:10",
      "strict-css-namespace-import:11",
      "strict-css-namespace-import:12",
    ],
  },
  {
    // An `import =` of a member makes a value of it, unless only types read that value. Vite keeps
    // one that is exported or written in a namespace whatever reads it.
    file: "namespace-alias-bad.tsx",
    code: `import * as read from "./looks.css.ts";
import * as whole from "./looks.css.ts";
import * as deep from "./looks.css.ts";
import * as named from "./looks.css.ts";
import * as exported from "./looks.css.ts";
import * as inner from "./looks.css.ts";
import * as drawn from "./looks.css.ts";
import * as extended from "./looks.css.ts";
import * as key from "./looks.css.ts";
import * as method from "./looks.css.ts";

import card = read.card;
import all = whole;
import part = deep.card;
import title = part.title;
import handed = named.card;
export import again = exported.card;

namespace Inner {
  import card = inner.card;
  export type Card = typeof card;
}

export { handed };
export const values = [card, all, title, <drawn.card />];
export class Held extends extended.Base {
  [key.name] = 1;
  [method.name]() {}
}
`,
    errors: [
      "strict-css-namespace-import:1",
      "strict-css-namespace-import:2",
      "strict-css-namespace-import:3",
      "strict-css-namespace-import:4",
      "strict-css-namespace-import:5",
      "strict-css-namespace-import:6",
      "strict-css-namespace-import:7",
      "strict-css-namespace-import:8",
      "strict-css-namespace-import:9",
      "strict-css-namespace-import:10",
    ],
  },
  ...["js", "mjs", "jsx"].map((extension) => ({
    // JavaScript has no type to read an import, so Vite keeps one that nothing reads.
    file: `namespace-bad.${extension}`,
    code: `import * as unread from "./looks.css.ts";
import card, * as beside from "./looks.css.ts";
import * as text from "./looks.css.ts?raw";

export { card };
`,
    errors: ["strict-css-namespace-import:1", "strict-css-namespace-import:2"],
  })),
  ...["d.ts", "d.mts", "d.cts"].map((extension) => ({
    // A declaration file is in no build.
    file: `namespace-good.${extension}`,
    code: `import * as looks from "./looks.css.ts";
export * as named from "./looks.css.ts";
export { looks };
`,
    errors: [],
  })),
  {
    // What a build takes. An import only types read is gone before the compiler sees the module,
    // `export *` and `import()` pass where every export of the module does, and a package's
    // module is a style module only where the package is one of the build's libraries. A query
    // that asks Vite for the file's text, its address or a worker names no style module.
    file: "namespace-good.ts",
    code: `import { card } from "./looks.css.ts";
import type * as types from "./looks.css.ts";
import * as typed from "./looks.css.ts";
import * as queried from "./looks.css.ts";
import * as unread from "./looks.css.ts";
import * as shadowed from "./looks.css.ts";
import * as handedOn from "./looks.css.ts";
import * as sheet from "./looks.css";
import * as other from "./looks.ts";
import * as theme from "acme/theme.css.js";
import * as vendored from "../node_modules/acme/theme.css.js";
import * as text from "./looks.css.ts?raw";
import * as address from "./looks.css.ts?v=2&url";
import * as worker from "./looks.css.ts?worker";
import * as part from "./looks.ts?from=page.css.ts";
import * as aliased from "./looks.css.ts";
import * as unreadAlias from "./looks.css.ts";
import * as declared from "./looks.css.ts";
import * as member from "./looks.css.ts";

import look = aliased.card;
import title = look.title;
import never = unreadAlias.card;

declare module "acme" {
  import * as looks from "./looks.css.ts";
  export * as named from "./looks.css.ts";
  export { looks };
}

declare class Declared extends declared.Base {
  [member.name]: 1;
  [member.method](): void;
}

export type { look };
export type Title = typeof title;
export type Instance = Declared;
export type Keyed = { [member.name]: 1 };
export interface AlsoKeyed {
  [member.name]: 1;
  [member.name](): void;
}
export abstract class Abstract {
  declare [member.name]: 1;
  abstract [member.other]: 1;
  abstract [member.method](): void;
}
export type { handedOn };
export { type handedOn as again };
export type * as named from "./looks.css.ts";
export * from "./looks.css.ts";
export * as source from "./looks.css.ts?raw";
export { address, card, other, part, sheet, text, theme, vendored, worker };
export type Card = typeof types.card | typeof typed.card | keyof typeof queried;
export type Case = typed.Case;
export interface Wide extends typed.Case {}
export class Held implements typed.Case {}
export const own = (shadowed: string) => shadowed;
export const later = () => import("./looks.css.ts");
`,
    errors: [],
  },
  {
    // A style module hands on anything, another style module's namespace included.
    file: "namespace-good.css.ts",
    code: `import * as looks from "./looks.css.ts";
export * as named from "./looks.css.ts";
export const card = looks.card;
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

await test("the strict-css preset reports a spread, a condition typed as text, a write in place and a namespace of a style module, by line", (context) => {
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
    // The cases read the preset's rules alone: an import a case leaves unused fails none.
    const found = diagnostics
      .filter(({ filename, code }) => filename === join(directory, file) && code.startsWith("kit("))
      .map(
        ({ code, labels }) => `${/^kit\((.+)\)$/.exec(code)?.[1] ?? code}:${labels[0]?.span.line}`,
      )
      .sort();

    assert.deepEqual(found, [...errors].sort(), `${file}: ${output}`);
  }
});
