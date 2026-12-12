// The compiler, run on a table of modules: what a compiled module holds, what is left out, what
// its stylesheet has rules for, what is refused, and that a pass leaves the realm as it found it.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import {
  assemble,
  compile,
  diagnose,
  printed,
  sheetMap,
  sheetOf,
  type Compiled,
} from "../../src/internal/compiler.ts";
import { printed as line } from "../../src/internal/errors.ts";
import { store } from "../../src/internal/registry.ts";
import { both, schemesOf, type Schemes } from "../../src/internal/schemes.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Token from "../../src/Token.ts";
import { classOf } from "../untyped.ts";
import { pointed } from "./app.ts";
import * as member from "./barrel-member.css.ts";
import { evaluated } from "./evaluated.ts";
import { table } from "./table.ts";

const hashed = { names: "hash" } as const;

const short = { names: "short", prefix: "", avoid: [], from: undefined } as const;

// The one module of a pass.
const only = (compiled: Compiled) => {
  const [module] = compiled.modules;

  return module === undefined ? Effect.die("The pass compiled no module.") : Effect.succeed(module);
};

const facts = Part.facts({ states: { on: true } });

const card = () => {
  const ink = Token.vars("compilerInk", { fg: "#102030" });
  const size = Token.dynamic("compilerSize", { unit: "px", initial: 0 });
  const part = Part.make("part", facts, { allow: ["color"] });
  const quiet = Look.make({ opacity: 0.5 });
  const lit = Look.make({ color: { rest: "#000011", [facts.states.on]: "#000012" } });

  return {
    ink,
    wash: Css.mix(ink.fg, 8, "transparent"),
    helper: (share: number) =>
      Css.mix(ink.fg, Css.number(share, { min: 0, max: 100 }), "transparent"),
    look: Look.make({ color: ink.fg, display: "grid" }),
    lit,
    cases: { quiet, lit },
    part,
    chip: Recipe.make(part, {
      base: Look.merge(lit, Look.make({ inlineSize: size })),
      variants: {
        quiet: Recipe.flag(quiet),
        roomy: Recipe.optional({ lg: Look.make({ gap: "8px" }) }),
      },
      dynamic: { size },
    }),
    over: Part.override(part, Look.make({ color: "#000013" })),
    hover: Cond.hover,
    size,
    columns: 3,
    labels: ["a", null, true],
    default: Look.make({ cursor: "grab" }),
  };
};

// A string an expected value has in place of one it matches.
const like = (pattern: RegExp): string =>
  // SAFETY: an asymmetric matcher stands where the expected value has the string it matches.
  expect.stringMatching(pattern) as string;

const cards = table({ card });

describe("a compiled module", () => {
  it.effect("holds looks, recipes, overrides, conditions and data as literals", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["card"]);
      const { rename } = yield* assemble(compiled, hashed, both);
      const { code } = yield* printed(yield* only(compiled), { rename });
      const module = yield* evaluated(code);

      // One import, of what marks each look and recipe as drawn, and nothing of the authoring
      // modules.
      expect([...code.matchAll(/\bimport\b.*$/gm)].map(([line]) => line)).toEqual([
        'import { compiled as f } from "@kutur-kit/strict-css/Drawing";',
      ]);
      expect(module["look"]).toEqual([like(/^co\d\w{5} di\d\w{5}$/)]);
      expect(module["over"]).toEqual(like(/^Oco\d\w{5}$/));
      expect(module["hover"]).toBe(":hover");
      expect(module["columns"]).toBe(3);
      expect(module["labels"]).toEqual(["a", null, true]);
      expect(module["default"]).toEqual([like(/^cu\d\w{5}$/)]);
      // A recipe: its base, its contract, its defaults, its tables, its dynamic prop and the
      // state its part writes.
      expect(module["chip"]).toEqual([
        like(/^co\d\w{5} wi\d\w{5}$/),
        /^(?:O(?:co)\d[\da-z]*(?: (?!$)|$))+$/,
        { quiet: false },
        [
          [["quiet"], { false: "", true: like(/^ op\d\w{5}$/) }],
          [["roomy"], { lg: like(/^ gp\d\w{5}$/), undefined: "" }],
        ],
        { size: [like(/^--y\w{6}$/), "px"] },
        /^data-(?:on)$/i,
      ]);
    }).pipe(Effect.provide(cards)),
  );

  it.effect("has as `undefined` what exists while styles are built, and says what each is", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["card"]);
      const module = yield* only(compiled);
      const { code } = yield* printed(module, yield* assemble(compiled, hashed, both));
      const exported = yield* evaluated(code);

      expect(Object.fromEntries(module.left)).toEqual({
        ink: "a token group",
        wash: "a value",
        helper: "a function",
        lit: "a look that reads a fact of a part, which a recipe of that part draws",
        part: "a contract",
        size: "a dynamic property",
      });
      expect(module.left.map(([name]) => exported[name])).toEqual(module.left.map(() => undefined));
      // Beside a look a compiled module keeps, one that reads a fact is `undefined` in place.
      expect(exported["cases"]).toEqual({
        quiet: [like(/^op\d\w{5}$/)],
        lit: undefined,
      });
    }).pipe(Effect.provide(cards)),
  );

  it.effect("keeps one object exported under two names as one object", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["twins"]);

      const { code } = yield* printed(
        yield* only(compiled),
        yield* assemble(compiled, hashed, both),
      );

      const exported = yield* evaluated(code);

      expect(exported["second"]).toBe(exported["first"]);
      expect(exported["lookAgain"]).toBe(exported["look"]);
      expect(exported["look"]).toEqual([like(/^cu\d\w{5}$/)]);
      // Two objects that are alike are two.
      expect(exported["alike"]).not.toBe(exported["first"]);
      expect(exported["alike"]).toEqual(exported["first"]);
      // The classes of the look are written once, so they are counted once for a short name.
      expect(code.match(/"cu\d\w{5}"/g)).toHaveLength(1);
    }).pipe(
      Effect.provide(
        table({
          twins: () => {
            const first = { n: 1 };
            const look = Look.make({ cursor: "grab" });

            return { first, second: first, alike: { n: 1 }, look, lookAgain: look };
          },
        }),
      ),
    ),
  );

  it.effect("writes an export under a name that is no identifier, and a default", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["odd"]);

      const { code } = yield* printed(
        yield* only(compiled),
        yield* assemble(compiled, hashed, both),
      );

      const exported = yield* evaluated(code);

      expect(exported["a-b"]).toBe(1);
      expect(exported["class"]).toBe(2);
      expect(exported["default"]).toBe(3);
    }).pipe(Effect.provide(table({ odd: () => ({ "a-b": 1, class: 2, default: 3 }) }))),
  );

  it.effect("keeps data exactly: a hole, `undefined`, negative zero and a key `__proto__`", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["data"]);

      const { code } = yield* printed(
        yield* only(compiled),
        yield* assemble(compiled, hashed, both),
      );

      const exported = yield* evaluated<{
        readonly sparse: ReadonlyArray<number | undefined>;
        readonly zero: number;
        readonly keyed: Readonly<Record<string, number | ReadonlyArray<number> | undefined>>;
      }>(code);

      const { sparse: list, keyed: object } = exported;

      expect(list).toHaveLength(4);
      expect([0 in list, 1 in list, 2 in list, 3 in list]).toEqual([true, false, true, false]);
      expect(list[2]).toBeUndefined();
      expect(Object.is(exported.zero, -0)).toBe(true);
      expect(Object.keys(object)).toEqual(["a", "__proto__", "b"]);
      expect(Object.hasOwn(object, "__proto__")).toBe(true);
      expect(Reflect.getPrototypeOf(object)).toBe(Object.prototype);
      expect(object["a"]).toBeUndefined();
    }).pipe(
      Effect.provide(
        table({
          data: () => ({
            // oxlint-disable-next-line no-sparse-arrays -- the hole is what the test is of
            sparse: [1, , undefined, ,],
            zero: -0,
            keyed: { a: undefined, ["__proto__"]: [1], b: 1 },
          }),
        }),
      ),
    ),
  );

  // A view that writes to what the style module froze throws in both, and reads no member of
  // `Object.prototype` off what the style module made with none.
  it.effect("keeps what was frozen frozen, and an object with no prototype without one", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["data"]);

      const { code } = yield* printed(
        yield* only(compiled),
        yield* assemble(compiled, hashed, both),
      );

      const exported = yield* evaluated<{
        readonly frozen: { readonly list: ReadonlyArray<number>; readonly loose: object };
        readonly bare: object;
        readonly plain: object;
      }>(code);

      expect(Object.isFrozen(exported.frozen)).toBe(true);
      expect(Object.isFrozen(exported.frozen.list)).toBe(true);
      expect(Object.isFrozen(exported.frozen.loose)).toBe(false);
      expect(Reflect.getPrototypeOf(exported.bare)).toBeNull();
      expect(Object.keys(exported.bare)).toEqual(["a"]);
      expect(Object.isFrozen(exported.plain)).toBe(false);
    }).pipe(
      Effect.provide(
        table({
          data: () => ({
            frozen: Object.freeze({ list: Object.freeze([1, 2]), loose: {} }),
            // In a literal, `__proto__: null` is the prototype and no key.
            bare: { __proto__: null, a: 1 },
            plain: { a: 1 },
          }),
        }),
      ),
    ),
  );
});

describe("a pass's stylesheet", () => {
  it.effect(
    "has the rules of the classes its exports hold, and of nothing else that was made",
    () =>
      Effect.gen(function* () {
        const compiled = yield* compile(["kept"]);
        const { css } = yield* assemble(compiled, hashed, both);

        // The look a recipe's row was made of has no class of its own in the build, and the look
        // nothing exports has none at all.
        expect(compiled.store.atoms.size).toBeGreaterThan(3);
        expect(css).toMatch(
          /^@layer sc,so;@layer sc\{:where\(:root\)\{color-scheme:light dark\}\.di\w+\{display:grid\}\.op\w+\{opacity:\.5\}\}@layer so\{\.Oco\w+\{color:#000021\}\}$/,
        );
      }).pipe(
        Effect.provide(
          table({
            kept: () => {
              const part = Part.make("part", Part.noFacts, {});

              Look.make({ color: "#000020", cursor: "grab" });

              return {
                chip: Recipe.make(part, {
                  base: Look.make({ display: "grid" }),
                  variants: { quiet: Recipe.flag(Look.make({ opacity: 0.5 })) },
                }),
                over: Part.override(part, Look.make({ color: "#000021" })),
              };
            },
          }),
        ),
      ),
  );

  it.effect(
    "registers a dynamic property a recipe lists and no look reads, under a short name too",
    () =>
      Effect.gen(function* () {
        const compiled = yield* compile(["listed"]);
        const assembled = yield* assemble(compiled, short, both);
        const { code } = yield* printed(yield* only(compiled), assembled);
        const exported = yield* evaluated(code);

        expect(assembled.css).toBe(
          '@layer sc{:where(:root){color-scheme:light dark}.a0{display:grid}}@property --a{syntax:"<length>";inherits:true;initial-value:0px}',
        );
        expect(exported["bar"]).toEqual([
          "a0",
          /^$/,
          undefined,
          undefined,
          { value: ["--a", "px"] },
        ]);
        expect(assembled.names?.dynamics).toEqual({ compilerUnread: "--a" });
      }).pipe(
        Effect.provide(
          table({
            listed: () => ({
              bar: Recipe.make(Part.make("bar", Part.noFacts, {}), {
                base: Look.make({ display: "grid" }),
                dynamic: { value: Token.dynamic("compilerUnread", { unit: "px", initial: 0 }) },
              }),
            }),
          }),
        ),
      ),
  );

  it.effect("is the same text from the same modules, in two passes and under both namings", () =>
    Effect.gen(function* () {
      const built = (named: typeof hashed | typeof short) =>
        Effect.gen(function* () {
          const compiled = yield* compile(["card"]);
          const assembled = yield* assemble(compiled, named, both);

          return [assembled.css, (yield* printed(yield* only(compiled), assembled)).code];
        });

      expect(yield* built(hashed)).toEqual(yield* built(hashed));
      expect(yield* built(short)).toEqual(yield* built(short));
      expect((yield* built(short))[0]?.length).toBeLessThan((yield* built(hashed))[0]?.length ?? 0);
    }).pipe(Effect.provide(cards)),
  );

  it.effect("is, for one module in dev, the rules of that module's exports", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["one", "two"]);
      const [one, two] = compiled.modules;

      expect(sheetOf(compiled.store, one?.exports ?? [])).toMatch(
        /^@layer sc\{\.cu\w+\{cursor:grab\}\}$/,
      );
      expect(sheetOf(compiled.store, two?.exports ?? [])).toMatch(
        /^@layer sc\{\.cu\w+\{cursor:pointer\}\}$/,
      );
    }).pipe(
      Effect.provide(
        table({
          one: () => ({ grab: Look.make({ cursor: "grab" }) }),
          two: () => ({ point: Look.make({ cursor: "pointer" }) }),
        }),
      ),
    ),
  );

  it.effect("maps each rule to the export that holds its class", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["mapped"]);
      const assembled = yield* assemble(compiled, short, both);
      const map = sheetMap("strict.css", assembled.css, compiled, assembled);

      const at = (rule: string) =>
        pointed(map, 0, assembled.css.lastIndexOf(".", assembled.css.indexOf(rule)));

      expect(at("{cursor:pointer}")).toEqual({ source: "mapped", line: 2 });
      expect(at("{cursor:grab}")).toEqual({ source: "mapped", line: 0 });
    }).pipe(
      Effect.provide(
        table(
          {
            mapped: () => ({
              grab: Look.make({ cursor: "grab" }),
              point: Look.make({ cursor: "pointer" }),
            }),
          },
          { mapped: "export const grab = 1;\n\nexport const point = 2;\n" },
        ),
      ),
    ),
  );
});

const here = fileURLToPath(import.meta.url);

// The line of this file that holds a marker, counted from one.
const lineOf = (marker: string): number =>
  readFileSync(here, "utf8")
    .split("\n")
    .findIndex((text) => text.includes(marker)) + 1;

describe("a module's namespace", () => {
  // A barrel's `export * as member` holds the module's namespace, whose one symbol key is its
  // tag "Module": that is no data, and the namespace is kept as an object of its members.
  it.effect("keeps an export that is a module's namespace", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["barrel"]).pipe(
        Effect.provide(table({ barrel: () => ({ member }) })),
      );

      const { rename } = yield* assemble(compiled, hashed, both);
      const module = yield* evaluated((yield* printed(yield* only(compiled), { rename })).code);

      expect(module["member"]).toEqual({ quiet: [like(/^cu\d\w{5}$/)], space: "1rem" });
    }),
  );
});

describe("a pass that is refused", () => {
  const refusedBy = (run: () => object) =>
    Effect.map(Effect.flip(compile(["bad"])), (refusal) => diagnose(refusal)).pipe(
      Effect.provide(table({ bad: run })),
    );

  it.effect("places what a style module threw at the line of the module that made the value", () =>
    Effect.gen(function* () {
      const diagnostic = yield* refusedBy(() => ({
        // SAFETY: a value the types refuse, as JavaScript writes it.
        bad: Look.make({ inlineSize: "1.rem" as "1rem" }), // marker: uncanonical
      }));

      expect(diagnostic).toMatchObject({
        code: "SC001",
        tag: "InvalidValue",
        file: here,
        line: lineOf("marker: uncanonical"),
      });
      expect(line(diagnostic)).toMatch(
        new RegExp(`^${here}:\\d+:\\d+ SC001 InvalidValue: inlineSize: "1\\.rem" is not taken\\. `),
      );
    }),
  );

  it.effect("places a recipe's tie at the recipe, many calls above where it is found", () =>
    Effect.gen(function* () {
      const loud = Look.make({ opacity: 1 });
      const quiet = Look.make({ opacity: 0.5 });

      const diagnostic = yield* refusedBy(() => ({
        // SAFETY: a recipe the types refuse, as JavaScript writes it. marker: tie, a line above
        chip: Recipe.make(Part.make("chip", Part.noFacts, {}), {
          base: Look.empty,
          variants: { loud: Recipe.flag(loud), quiet: Recipe.flag(quiet) } as never,
        }),
      }));

      expect(diagnostic).toMatchObject({
        code: "SC005",
        file: here,
        line: lineOf("marker: tie") + 1,
      });
    }),
  );

  it.effect("says of anything else a module threw which module it was", () =>
    Effect.gen(function* () {
      const diagnostic = yield* refusedBy(() => {
        throw new TypeError("document is not defined");
      });

      expect(diagnostic.message).toMatch(
        /^bad threw when it ran at \S+compiler\.test\.ts:\d+:\d+: TypeError: document is not defined\. A style module runs at build time, in Node: /,
      );
      expect(diagnostic.code).toBe("SC101");
    }),
  );

  it.effect("refuses an export that holds a look and a token", () =>
    Effect.gen(function* () {
      const diagnostic = yield* refusedBy(() => {
        const ink = Token.vars("compilerMixed", { fg: "#102030" });

        return { theme: { ink: ink.fg, look: Look.make({ color: ink.fg }) } };
      });

      expect(line(diagnostic)).toBe(
        "bad SC102 MixedExport: bad: the export theme holds a look at theme.look, which a compiled module keeps, and a token at theme.ink, which exists while styles are built. Export them apart.",
      );
    }),
  );

  it.effect("refuses an export that is a look's classes as text", () =>
    Effect.gen(function* () {
      const diagnostic = yield* refusedBy(() => ({
        text: `${classOf(Look.make({ cursor: "grab" }))} extra`,
      }));

      expect(diagnostic.message).toMatch(
        /^bad: text is text that holds the class cu\d\w{5}, and is no look: /,
      );
      expect(diagnostic.code).toBe("SC110");
    }),
  );

  // Each is a value no literal holds as the style module made it. They were a raw `RangeError`,
  // the getter's own error with no module, a key left out without a word, and for the object
  // that holds itself a `MixedExport` that named "an instance of Object".
  it.effect.each([
    {
      what: "an object that holds itself",
      made: () => {
        const self = { plain: 1, self: {} };

        self.self = self;

        return { self };
      },
      says: "bad: the export self.self is not kept: it holds itself, and a literal has no way to say so.",
    },
    {
      what: "an object with a symbol for a key",
      made: () => ({ keyed: { plain: 1, [Symbol.for("compilerTest")]: 2 } }),
      says: "bad: the export keyed is not kept: it has a key that is a symbol.",
    },
    {
      what: "a member whose getter throws",
      made: () => ({
        bag: {
          get broken(): number {
            throw new Error("getter ran");
          },
        },
      }),
      says: "bad: the export bag is not kept: reading it threw getter ran.",
    },
    {
      what: "data nested past 64 levels",
      made: () => ({
        deep: Array.from({ length: 20_000 }).reduce<{ readonly d?: object }>(
          (inside) => ({ d: inside }),
          {},
        ),
      }),
      says: `bad: the export deep${".d".repeat(64)} is not kept: it nests deeper than 64 levels.`,
    },
  ])("refuses an export that is $what", ({ made, says }) =>
    Effect.gen(function* () {
      const diagnostic = yield* refusedBy(made);

      expect(diagnostic.code).toBe("SC111");
      expect(diagnostic.message).toBe(
        `${says} A compiled style module holds each export as a literal.`,
      );
    }),
  );

  // Under short names the class in such a text would stay hashed and match no rule.
  it.effect.each([
    { what: "a selector", write: (name: string) => `.${name}` },
    { what: "a selector with a state", write: (name: string) => `a:hover>.${name}:focus` },
    { what: "a quoted attribute", write: (name: string) => `[class~="${name}"]` },
  ])("refuses an export that is a look's class inside $what", ({ write }) =>
    Effect.gen(function* () {
      const diagnostic = yield* refusedBy(() => ({
        selector: write(classOf(Look.make({ cursor: "grab" }))),
      }));

      expect(diagnostic.code).toBe("SC110");
      expect(diagnostic.message).toMatch(/^bad: selector is text that holds the class cu\d\w{5}/);
    }),
  );

  it.effect("leaves the realm's store as it was, and nothing of the pass in it", () =>
    Effect.gen(function* () {
      const before = store();
      const held = Sheet.css();

      yield* Effect.flip(
        compile(["bad"]).pipe(
          Effect.provide(
            table({
              bad: () => {
                Look.make({ color: "#0000c1" });

                throw new Error("stop");
              },
            }),
          ),
        ),
      );

      expect(store()).toBe(before);
      expect(Sheet.css()).toBe(held);
      expect(held).not.toContain("#0000c1");
    }),
  );
});

describe("the schemes the app draws", () => {
  it.effect("are stated on the stylesheet's root, in the order color-scheme writes them", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["page"]).pipe(
        Effect.provide(table({ page: () => ({ box: Look.make({ zIndex: 32 }) }) })),
      );

      const root = (schemes: Schemes) =>
        Effect.map(
          assemble(compiled, hashed, schemes),
          ({ css }) => /^@layer sc\{:where\(:root\)\{([^}]*)\}/.exec(css)?.[1],
        );

      expect(yield* root(["light"])).toBe("color-scheme:light");
      expect(yield* root(["dark"])).toBe("color-scheme:dark");
      expect(yield* root(schemesOf(["light", "dark"]))).toBe("color-scheme:light dark");
    }),
  );
});

describe("a class of a module that ran in an earlier pass", () => {
  it.effect("is drawn by a later pass that exports it, though its module does not run again", () =>
    Effect.gen(function* () {
      // As a dependency Node loaded once: the look is made in the first pass alone.
      let made: Look.Free | undefined;

      const modules = table({ lib: () => ({ lifted: (made ??= Look.make({ zIndex: 31 })) }) });

      const first = yield* assemble(
        yield* compile(["lib"]).pipe(Effect.provide(modules)),
        hashed,
        both,
      );

      const second = yield* assemble(
        yield* compile(["lib"]).pipe(Effect.provide(modules)),
        hashed,
        both,
      );

      expect(first.css).toMatch(
        /^@layer sc\{:where\(:root\)\{color-scheme:light dark\}\.zi\w+\{z-index:31\}\}$/,
      );
      expect(second.css).toBe(first.css);
    }),
  );
});
