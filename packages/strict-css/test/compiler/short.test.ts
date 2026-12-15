// Short names: what a build calls its classes, keys and custom properties, and that a contract
// decides the same under them as under hashed names.

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import { assemble, compile, printed, type Compiled } from "../../src/internal/compiler.ts";
import { both } from "../../src/internal/schemes.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Token from "../../src/Token.ts";
import { animated, size } from "../animated.ts";
import { built, h } from "../h.ts";
import { thrown } from "../thrown.ts";
import { untyped } from "../untyped.ts";
import { evaluated, type Literal } from "./evaluated.ts";
import { table } from "./table.ts";

const hashed = { names: "hash" } as const;

const named = (given: { readonly prefix?: string; readonly avoid?: ReadonlyArray<string> } = {}) =>
  ({
    names: "short",
    prefix: given.prefix ?? "",
    avoid: given.avoid ?? [],
    from: undefined,
  }) as const;

// The exports of a pass's one module under some names. `A` is what the module exports.
const exportsOf = <A = Readonly<Record<string, Literal>>>(
  compiled: Compiled,
  naming: Parameters<typeof assemble>[1],
) =>
  Effect.gen(function* () {
    const assembled = yield* assemble(compiled, naming, both);
    const [module] = compiled.modules;

    const text = yield* module === undefined
      ? Effect.die("The pass compiled no module.")
      : printed(module, assembled);

    return { assembled, exported: yield* evaluated<A>(text.code) };
  });

describe("short names", () => {
  const counted = table({
    counted: () => {
      const common = Look.make({ display: "grid" });

      return {
        // `display: grid` is written three times, `display: block` once.
        a: common,
        b: common,
        c: Look.merge(common, Look.make({ cursor: "grab" })),
        d: Look.make({ display: "block" }),
      };
    },
  });

  it.effect(
    "give the class written most the first name of its key, and the key written most the first letter",
    () =>
      Effect.gen(function* () {
        const { assembled, exported } = yield* exportsOf(yield* compile(["counted"]), named());

        expect(exported).toMatchObject({ a: ["a0"], b: ["a0"], c: ["b0 a0"], d: ["a1"] });
        expect(assembled.css).toBe(
          "@layer sc{:where(:root){color-scheme:light dark}.a0{display:grid}.a1{display:block}.b0{cursor:grab}}",
        );
      }).pipe(Effect.provide(counted)),
  );

  it.effect(
    "shares one class across inseparable declarations and rejects a partial server look",
    () =>
      Effect.gen(function* () {
        const client = yield* compile(["client"]);
        const { assembled, exported } = yield* exportsOf(client, named());

        expect(exported).toMatchObject({ first: ["a0"], second: ["a0 c0"], third: ["c0"] });
        expect(assembled.css).toContain(".a0{display:grid}");
        expect(assembled.css).toContain(".a0{cursor:grab}");

        const server = yield* compile(["server"]);
        const error = yield* Effect.flip(exportsOf(server, { ...named(), from: assembled.names }));
        expect(error._tag).toBe("NamesMissing");
      }).pipe(
        Effect.provide(
          table({
            client: () => ({
              first: Look.make({ display: "grid", cursor: "grab" }),
              second: Look.make({ display: "grid", cursor: "grab", opacity: 0.5 }),
              third: Look.make({ opacity: 0.5 }),
            }),
            server: () => ({ first: Look.make({ display: "grid" }) }),
          }),
        ),
      ),
  );

  it.effect("shares state rules and keeps later branches that restore a base value", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["states"]);
      const { css } = yield* assemble(compiled, named(), both);

      expect(css.match(/:where\(:active\)\{opacity:1\}/g)).toHaveLength(1);
      expect(css).toMatch(/:is\(\.\w+,\.\w+\):where\(:active\)\{opacity:1\}/);
      expect(css).not.toContain(":where(:focus-visible){opacity:.75}");
      expect(css).toMatch(
        /:where\(:active\)\{opacity:1\}.*:where\([^)]*focus-visible[^)]*\)\{opacity:\.25\}/,
      );
    }).pipe(
      Effect.provide(
        table({
          states: () => ({
            first: Look.make({
              opacity: { rest: 0.25, [Cond.active]: { rest: 1, [Cond.focusVisible]: 0.25 } },
            }),
            second: Look.make({ opacity: { rest: 0.5, [Cond.active]: 1 } }),
            same: Look.make({ opacity: { rest: 0.75, [Cond.focusVisible]: 0.75 } }),
          }),
        }),
      ),
    ),
  );

  it.effect("skip a class the build may not use, and put a prefix before every key", () =>
    Effect.gen(function* () {
      const avoided = yield* exportsOf(yield* compile(["counted"]), named({ avoid: ["a0"] }));
      const prefixed = yield* exportsOf(yield* compile(["counted"]), named({ prefix: "app" }));

      expect(avoided.exported).toMatchObject({ a: ["a1"], d: ["a2"] });
      expect(prefixed.exported).toMatchObject({ a: ["appa0"], c: ["appb0 appa0"] });
    }).pipe(Effect.provide(counted)),
  );

  // The capital is what a contract reads a class by, so it stays first: `Names.prefix` says so.
  it.effect(
    "put a prefix after the capital that leads an override, a theme and a mark, and before a custom property and keyframes",
    () =>
      Effect.gen(function* () {
        const { assembled, exported } = yield* exportsOf(
          yield* compile(["capitals"]),
          named({ prefix: "app" }),
        );

        expect(exported).toMatchObject({
          own: "Oappa0",
          marked: ["Bapp0 appa1"],
          themed: ["Aapp0"],
          moving: [expect.stringMatching(/^appb0( app[c-z]0)+$/)],
        });
        expect(assembled.css).toContain(".Aapp0{--appa:#000001}");
        expect(assembled.css).toContain("@keyframes appk0{");
      }).pipe(
        Effect.provide(
          table({
            capitals: () => {
              const tone = Token.vars("prefixTone", { base: "#102030" });
              const part = Part.make("part", Part.noFacts, { allow: ["display"] });

              return {
                own: Part.override(part, Look.make({ display: "grid" })),
                marked: Look.make({ mark: Cond.mark("prefixRow"), display: "block" }),
                themed: Token.theme(tone, { base: "#000001" }),
                moving: animated({
                  animationName: Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
                }),
              };
            },
          }),
        ),
      ),
  );

  it.effect(
    "keep a token's and a mark's key uppercase, and never start one with the O of an override",
    () =>
      Effect.gen(function* () {
        const { assembled, exported } = yield* exportsOf<
          Readonly<Record<string, readonly [string]>>
        >(yield* compile(["marked"]), named());

        const classes = Object.values(exported).flatMap(([look]) => look.split(" "));

        // Twenty marks are twenty uppercase keys: one more than reaches the letter O.
        expect(classes.filter((name) => /^[A-Z]/.test(name))).toHaveLength(20);
        expect(classes.filter((name) => name.startsWith("O"))).toEqual([]);
        expect(new Set(classes).size).toBe(classes.length);
        expect(Object.values(assembled.names?.keys ?? {})).toContain("P");
      }).pipe(
        Effect.provide(
          table({
            marked: () =>
              Object.fromEntries(
                Array.from({ length: 20 }, (_, index) => [
                  `look${index}`,
                  // A name made in a loop is no literal, which the types refuse.
                  Look.make({ mark: untyped(Cond.mark)(`shortMark${index}`) }),
                ]),
              ),
          }),
        ),
      ),
  );
});

// Contracts of every kind, and an override of each key a caller might set.
const contracts = () => {
  const tone = Token.vars("shortTone", { base: "#102030" });
  const other = Token.vars("shortOther", { base: "#203040" });
  const facts = Part.facts({ states: { on: true }, writes: ["position"] });

  const anything = Part.make("anything", Part.noFacts, {
    tokens: [tone, other],
    pseudos: ["::before"],
  });

  const deny = Part.make("deny", facts, { deny: ["boxShadow", "display"], tokens: [tone] });

  const allow = Part.make("allow", Part.noFacts, {
    allow: ["color", "opacity"],
    pseudos: ["::before"],
  });

  const none = Part.make("none", Part.noFacts, { allow: [] });
  const base = Look.make({ cursor: "grab" });
  const own = Part.override(deny, Look.make({ opacity: 0.5 }));

  return {
    deny: Recipe.make(deny, { base }),
    allow: Recipe.make(allow, { base }),
    none: Recipe.make(none, { base }),
    narrowed: Recipe.make(Part.narrow(deny, own), { base }),
    overrides: {
      color: Part.override(anything, Look.make({ color: "#000031" })),
      opacity: Part.override(anything, Look.make({ opacity: 0.25 })),
      display: Part.override(anything, Look.make({ display: "none" })),
      shadow: Part.override(
        anything,
        Look.make({ boxShadow: Css.shadow({ blur: "2px", color: "#000" }) }),
      ),
      position: Part.override(anything, Look.make({ position: "absolute" })),
      before: Part.override(anything, Look.make({ "::before": { color: "#000032" } })),
      tone: Part.override(anything, Token.theme(tone, { base: "#000033" })),
      other: Part.override(anything, Token.theme(other, { base: "#000034" })),
      two: Part.override(anything, Look.make({ color: "#000035", opacity: 0.75 })),
      mixed: Part.override(anything, Look.make({ color: "#000036", display: "block" })),
    },
  };
};

type Contracts = ReturnType<typeof contracts>;

const recipes = ["deny", "allow", "none", "narrowed"] as const;

// Whether each recipe takes each override: the override's classes drawn, or the refusal.
const decisions = (held: Contracts) =>
  Object.fromEntries(
    recipes.flatMap((recipe) =>
      Object.entries(held.overrides).map(([name, override]) => [
        `${recipe} ${name}`,
        thrown(() => {
          // An override made for another contract is what the types refuse and a cast gives.
          built(untyped(Style.on)(h, "div", held[recipe], { override }));
        }).replace(/ \{.*$/, ""),
      ]),
    ),
  );

describe("a token under short names", () => {
  it.effect("never takes the name of a custom property its part writes", () =>
    Effect.gen(function* () {
      const { assembled } = yield* exportsOf(yield* compile(["placed"]), named());

      // The part writes `--a` and `--b` inline. The token would be `--a`, the first short name.
      expect(assembled.css).toBe(
        "@layer sc{:where(:root){color-scheme:light dark;--c:4px}.a0{row-gap:var(--c)}.b0{inset-inline-start:var(--b)}.c0{inset-block-start:var(--a)}}",
      );
    }).pipe(
      Effect.provide(
        table({
          placed: () => {
            const facts = Part.facts({ vars: { a: "length", b: "length" } });
            const gap = Token.vars("shortGap", { row: "4px" });

            return {
              popup: Recipe.make(Part.make("popup", facts, {}), {
                base: Look.make({
                  insetBlockStart: facts.vars.a,
                  insetInlineStart: facts.vars.b,
                  rowGap: gap.row,
                }),
              }),
            };
          },
        }),
      ),
    ),
  );
});

describe("a contract under short names", () => {
  it.effect("takes and refuses the overrides it takes and refuses under hashed names", () =>
    Effect.gen(function* () {
      // The exports of `contracts`, compiled: the same names, each a literal `Style` reads.
      const long = yield* exportsOf<Contracts>(yield* compile(["contracts"]), hashed);
      const short = yield* exportsOf<Contracts>(yield* compile(["contracts"]), named());
      const decided = decisions(short.exported);

      expect(decided).toEqual(decisions(long.exported));
      // The comparison is of decisions that differ: each contract takes some and refuses some.
      expect(decided).toMatchObject({
        "deny color": "nothing",
        "deny display": "StyleError Denied",
        "deny shadow": "StyleError Denied",
        "deny position": "StyleError Denied",
        "deny before": "StyleError Denied",
        "deny tone": "nothing",
        "deny other": "StyleError Denied",
        "deny mixed": "StyleError Denied",
        "allow color": "nothing",
        "allow two": "nothing",
        "allow display": "StyleError Denied",
        "allow before": "nothing",
        "allow tone": "StyleError Denied",
        "none color": "StyleError Denied",
        "narrowed color": "nothing",
        "narrowed opacity": "StyleError Denied",
        "narrowed two": "StyleError Denied",
      });
    }).pipe(Effect.provide(table({ contracts }))),
  );

  // A value for each of fourteen longhands: an override of each is a key of the build.
  const values = {
    color: "#000041",
    opacity: 0.125,
    display: "none",
    cursor: "text",
    zIndex: 3,
    position: "absolute",
    flexGrow: 1,
    flexShrink: 0,
    rowGap: "2px",
    columnGap: "2px",
    inlineSize: "2px",
    blockSize: "2px",
    fontSize: size("2px"),
    columnRuleWidth: "2px",
  } as const;

  const wide = table({
    contracts: () => {
      const any = Part.make("any", Part.noFacts, {});
      const base = Look.make({ boxSizing: "border-box" });

      return {
        few: Recipe.make(Part.make("few", Part.noFacts, { allow: ["color", "opacity"] }), { base }),
        most: Recipe.make(Part.make("most", Part.noFacts, { deny: ["color", "opacity"] }), {
          base,
        }),
        none: Recipe.make(Part.make("none", Part.noFacts, { allow: [] }), { base }),
        overrides: Object.fromEntries(
          Object.entries(values).map(([name, value]) => [
            name,
            // SAFETY: each pair above is a longhand and a value it takes.
            Part.override(any, untyped(Look.make)({ [name]: value })),
          ]),
        ),
      };
    },
  });

  it.effect("is written as the keys it takes or the keys it refuses, whichever is shorter", () =>
    Effect.gen(function* () {
      // A compiled recipe is a list whose second member is its contract's expression.
      const { exported } = yield* exportsOf<{
        readonly [name: string]: readonly [string, RegExp];
        readonly overrides: never;
      }>(yield* compile(["contracts"]), named());

      const contract = (name: string) => exported[name]?.[1] ?? /never/;

      const [, keys = "no keys"] =
        /^\^\(\?:O(\(\?:[a-z]\|[a-z]\))/.exec(contract("few").source) ?? [];

      // Two of the build's fourteen keys, listed; twelve, as every key but the two; none.
      expect(contract("few").source).toBe(String.raw`^(?:O${keys}\d[\da-z]*(?: (?!$)|$))+$`);
      expect(contract("most").source).toBe(
        String.raw`^(?:O(?!${keys}\d)[a-zA-Z]+\d[\da-z]*(?: (?!$)|$))+$`,
      );
      expect(contract("none").source).toBe("^$");

      // Each decides of every override of the build as its contract says.
      const overrides = (yield* exportsOf<{ readonly overrides: Readonly<Record<string, string>> }>(
        yield* compile(["contracts"]),
        named(),
      )).exported.overrides;

      const takes = (name: string) =>
        Object.entries(overrides).flatMap(([key, override]) =>
          contract(name).test(override) ? [key] : [],
        );

      expect(takes("few")).toEqual(["color", "opacity"]);
      expect(takes("most")).toEqual(Object.keys(values).slice(2));
      expect(takes("none")).toEqual([]);
    }).pipe(Effect.provide(wide)),
  );

  it.effect("is drawn by a compiled recipe whose rows have no prototype to read a case from", () =>
    Effect.gen(function* () {
      const { exported } = yield* exportsOf<{ readonly chip: Recipe.Any }>(
        yield* compile(["rows"]),
        named(),
      );

      const drawn = (props: Readonly<Record<string, string | boolean | undefined>>) =>
        thrown(() => {
          built(untyped(Style.on)(h, "div", exported.chip, { props }));
        });

      expect(drawn({ tone: "loud", quiet: true })).toBe("nothing");

      // Read through a prototype, each of these would find a member and draw its text.
      const refused = (tone: string, quiet: string | boolean): string =>
        `StyleError UnknownCase ${JSON.stringify({ variants: ["tone", "quiet"], props: { tone, quiet } })}`;

      expect(
        ["toString", "constructor", "__proto__", "hasOwnProperty"].map((tone) =>
          drawn({ tone, quiet: true }),
        ),
      ).toEqual(
        ["toString", "constructor", "__proto__", "hasOwnProperty"].map((tone) =>
          refused(tone, true),
        ),
      );
      expect(drawn({ tone: "loud", quiet: "valueOf" })).toBe(refused("loud", "valueOf"));
      // `{}.constructor.name` is text: read through a prototype it would be drawn as a class.
      expect(drawn({ tone: "constructor", quiet: "name" })).toBe(refused("constructor", "name"));
    }).pipe(
      Effect.provide(
        table({
          rows: () => ({
            chip: Recipe.make(Part.make("chip", Part.noFacts, {}), {
              base: Look.empty,
              variants: {
                tone: { loud: Look.make({ opacity: 1 }), calm: Look.make({ opacity: 0.5 }) },
                quiet: Recipe.flag(),
              },
              compound: {
                both: { when: { tone: "calm", quiet: true }, look: Look.make({ opacity: 0.25 }) },
              },
            }),
          }),
        }),
      ),
    ),
  );
});
