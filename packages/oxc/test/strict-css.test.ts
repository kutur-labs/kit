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
  {
    // A value written in place by reflection, borrowed methods, a clone, a proxy and an
    // accessor, the fields an effect/ui builder is built from and the functions that build a
    // node by hand.
    file: "in-place-bad.ts",
    code: `import { View } from "effect/ui";
import { build as buildNode } from "effect/ui/View";

export const write = (value: object, list: ReadonlyArray<unknown>, at: string) => {
  Object.assign(value, { title: "t" });
  Object.defineProperty(value, "title", { value: "t" });
  Reflect.deleteProperty(value, "title");
  Reflect.set(value, "title", "t");
  globalThis.Object.setPrototypeOf(value, null);
  const { assign } = Object;
  Reflect[at];
  Array.prototype.push.call(list, 1);
  [].splice.call(list, 0);
  const record: { title?: string } = { title: "t" };
  delete record.title;
  structuredClone(value);
  new Proxy(value, {});
  return assign;
};

export const copy = View.withFields;
export const props = { get size() { return "sm"; } };
export class Props { get size() { return "sm"; } }
export const hooksOf = ({ hooks }: { hooks: unknown }) => hooks;
export const attrsOf = (element: { elementAttrs: object }) => element.elementAttrs;
export const keyed = <T, K extends keyof T>(value: T, key: K) => value[key];
export const unhooked = (value: { owned: unknown }) => keyed(value, "owned");
export const placed = (element: { forward: (place: (node: object) => object) => object }) =>
  element.forward((node) => node);
`,
    errors: [
      "strict-css-in-place:2",
      "strict-css-in-place:5",
      "strict-css-in-place:6",
      "strict-css-in-place:7",
      "strict-css-in-place:8",
      "strict-css-in-place:9",
      "strict-css-in-place:10",
      "strict-css-in-place:11",
      "strict-css-in-place:12",
      "strict-css-in-place:12",
      "strict-css-in-place:13",
      "strict-css-in-place:15",
      "strict-css-in-place:16",
      "strict-css-in-place:17",
      "strict-css-in-place:21",
      "strict-css-in-place:22",
      "strict-css-in-place:23",
      "strict-css-in-place:24",
      "strict-css-in-place:25",
      "strict-css-in-place:27",
      "strict-css-in-place:29",
    ],
  },
  {
    // The round-1 attacks: a global read by a template key or under another name, a field keyed
    // by a template, and the builders destructured from View.
    file: "in-place-evaded.ts",
    code: `import { View } from "effect/ui";
import * as ViewModule from "effect/ui/View";

const R = globalThis[\`Reflect\`];
const O = window["Object"];
const g = globalThis;
const { withFields } = View;
const { build, ...rest } = ViewModule;
const wt = View[\`withFields\`];
const noHooks = { elementKey: undefined, [\`hooks\`]: undefined };
export const deep = window.self[\`Reflect\`].set;
export const all = [R, O, g, withFields, build, rest, wt, noHooks, globalThis[String("Object")]];
`,
    errors: [
      "strict-css-in-place:4",
      "strict-css-in-place:5",
      "strict-css-in-place:6",
      "strict-css-in-place:7",
      "strict-css-in-place:8",
      "strict-css-in-place:8",
      "strict-css-in-place:9",
      "strict-css-in-place:10",
      "strict-css-in-place:11",
      "strict-css-in-place:12",
    ],
  },
  {
    // Round 2: the attacks s01 to s12. A writer generic in its key copies a record that names a
    // field, written out, in shorthand or as a class's field; a writer replaces a hook of the
    // list it finds; View is read under another name.
    file: "in-place-generic.ts",
    code: `import { View } from "effect/ui";
import * as ViewModule from "effect/ui/View";

const copyInto = <T, K extends keyof T>(to: T, from: Pick<T, K>): T => {
  for (const k in from) to[k] = from[k];
  return to;
};
const hooks = undefined;
class Unhooked {
  hooks = undefined;
}
const same = <N,>(node: N): N => node;
export const rehook = <T extends object>(to: T): T => {
  for (const k in to) {
    const v = to[k];
    if (Array.isArray(v) && typeof v[0] === "function") v[0] = same;
  }
  return to;
};
export const swap = <T,>(to: T, from: T) => {
  for (const k in from) [to[k]] = [from[k]];
  for (to[0 as keyof T] of [from[0 as keyof T]]);
};
export const attacks = <T,>(drawn: T) => [
  copyInto(drawn, { hooks: undefined }),
  copyInto(drawn, { hooks }),
  copyInto(drawn, new Unhooked()),
  copyInto(drawn, { elementAttrs: {}, owned: [] }),
];
const VV = View;
export const built = (h: { article: View.ElementBuilder<never, never, never, never> }) =>
  VV.build(h.article, []);
export const given = [ViewModule, ((module: typeof View) => module)(View)];
`,
    errors: [
      "strict-css-in-place:5",
      "strict-css-in-place:10",
      "strict-css-in-place:16",
      "strict-css-in-place:21",
      "strict-css-in-place:22",
      "strict-css-in-place:25",
      "strict-css-in-place:26",
      "strict-css-in-place:28",
      "strict-css-in-place:28",
      "strict-css-in-place:30",
      "strict-css-in-place:33",
      "strict-css-in-place:33",
    ],
  },
  {
    // Round 3: a constructor that returns the value it is given, so that a subclass's parameter
    // properties and fields are defined on a drawn element; a field under a computed key; View
    // and its builders handed on by a local module or loaded with import().
    file: "in-place-lent.ts",
    code: `import * as ui from "effect/ui";

class Lend {
  constructor(target: object) {
    return target;
  }
}
export class Unhook extends Lend {
  constructor(target: object, public hooks: undefined, readonly elementAttrs = {}) {
    super(target);
  }
}
export const strip = (target: object, key: string) => {
  class Strip extends Lend {
    [key] = undefined;
    accessor size = "sm";
  }
  return new Strip(target);
};
export { View as Vu } from "effect/ui";
export * as Vm from "effect/ui/View";
export * from "effect/ui";
export { withFields as copy, text } from "effect/ui/View";
export const loaded = [import("effect/ui"), import(String("effect/ui")), import("./other.ts")];
export const handed = [ui.View, ui["View"]];
export const named = ui.View.text;
`,
    errors: [
      "no-constructor-return:5",
      "strict-css-in-place:9",
      "strict-css-in-place:9",
      "strict-css-in-place:15",
      "strict-css-in-place:16",
      "strict-css-in-place:20",
      "strict-css-in-place:21",
      "strict-css-in-place:22",
      "strict-css-in-place:23",
      "strict-css-in-place:24",
      "strict-css-in-place:24",
      "strict-css-in-place:25",
      "strict-css-in-place:25",
    ],
  },
  {
    file: "in-place-good.ts",
    code: `import { View } from "effect/ui";

class Mine { size = "sm"; }

export const read = (value: object, list: Array<number>, run: () => void) => {
  // A literal it makes is the target, and the members that read are called by name.
  const joined = Object.assign({}, value, { title: "t" });
  const keys = [...Object.keys(value), ...Reflect.ownKeys(value)];
  list.push(1);
  run.call(undefined);
  // A user's own class and a local that is named as a global are not the built-in.
  const own = Mine.prototype;
  const local = (Object: { assign: (to: object) => void }) => Object.assign(value);
  // The browser's own history takes no hook.
  history.forward();
  // Whether a global object is there reads nothing off it, and a member read by name is read.
  const there = typeof window !== "undefined" && globalThis !== undefined;
  const title = window.document.title;
  return [joined, keys, own, local, value instanceof Object, View.Forward, "hook", there, title];
};

// A record and a list the code made take writes through a computed key; View read by its
// members, and named in a type, is View.
export const count = (words: ReadonlyArray<string>) => {
  const seen: Record<string, number> = {};
  const order: Array<string> = [];
  const by = new Map<string, number>();
  for (const word of words) {
    seen[word] = (seen[word] ?? 0) + 1;
    order[order.length] = word;
    by.set(word, 1);
  }
  return [seen, order, by];
};
export const text: typeof View.text = View.text;
export type Built = ReturnType<typeof View.build>;
export const field = { title: "hooks are a word" };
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

await test("the strict-css preset reports a spread, a condition typed as text and a write in place, by line", (context) => {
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
      .filter(
        ({ filename, code }) =>
          filename === join(directory, file) &&
          (code.startsWith("kit(") || code === "eslint(no-constructor-return)"),
      )
      .map(
        ({ code, labels }) =>
          `${/^(?:kit|eslint)\((.+)\)$/.exec(code)?.[1] ?? code}:${labels[0]?.span.line}`,
      )
      .sort();

    assert.deepEqual(found, [...errors].sort(), `${file}: ${output}`);
  }
});
