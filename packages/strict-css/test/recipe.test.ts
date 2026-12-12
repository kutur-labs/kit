// What a recipe compiles to: the tables a view reads, and what `Recipe.make` refuses when a
// style module runs. The types refuse the same programs first (test/types).
import { describe, expect, it } from "vitest";

import * as Css from "../src/Css.ts";
import * as Style from "../src/effect-ui/Style.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Refusal from "../src/Refusal.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { animated } from "./animated.ts";
import { built, h } from "./h.ts";
import { said, thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

const facts = Part.facts({ states: { open: true }, writes: ["translate"] });

const part = Part.make("part", facts, { deny: ["boxShadow"] });

// Looks of one key, told apart by the colour: the type keeps the key and forgets which colour.
const ink = (color: `#${string}`): Look.Look<{ readonly color: "#000" }> =>
  untyped(Look.make)({ color });

const make = untyped(Recipe.make);

// What a declaration of a class is, read from the stylesheet: the test says what is drawn, not
// which class draws it.
const drawn = (element: {
  readonly attrs: Readonly<Record<string, string>>;
}): ReadonlyArray<string> => {
  const sheet = Sheet.css();

  return (element.attrs["class"] ?? "")
    .split(" ")
    .filter((name) => name !== "")
    .flatMap((name) => new RegExp(`\\.${name}(?:,[^{]*)?\\{([^}]*)\\}`).exec(sheet)?.[1] ?? [])
    .sort();
};

// Cases with an own property named `__proto__`, which an object literal cannot write.
const protoCase: unknown = JSON.parse('{ "__proto__": 1 }');

describe("a recipe", () => {
  const pad = Token.dynamic("recipeTestPad", { unit: "px", initial: 0 });

  const recipe = Recipe.make(part, {
    base: Look.make({ display: "grid", color: "#000001", gap: "1px" }),
    variants: {
      tone: Recipe.withDefault(
        { plain: Look.empty, loud: Look.make({ color: "#000002" }) },
        "plain",
      ),
      size: Recipe.optional({ sm: Look.make({ gap: "2px" }), lg: Look.make({ gap: "3px" }) }),
      on: Recipe.flag(Look.make({ opacity: { rest: 1, [facts.states.open]: 0.5 } })),
    },
    compound: {
      loudOn: { when: { tone: "loud", on: true }, look: Look.make({ color: "#000003" }) },
    },
    dynamic: { pad },
  });

  const draw = (props: Recipe.Props<typeof recipe>) =>
    drawn(
      built(
        Style.on(h, "div", recipe, {
          props: { size: undefined, on: undefined, tone: undefined, ...props },
        }),
      ),
    );

  it("draws its base and each variant's default for props left out", () => {
    expect(draw({ pad: 0 })).toEqual(["color:#000001", "display:grid", "gap:1px"]);
  });

  it("draws a case in place of the base's key, and a compound in place of both", () => {
    expect(draw({ pad: 0, tone: "loud", size: "lg" })).toEqual([
      "color:#000002",
      "display:grid",
      "gap:3px",
    ]);
    expect(draw({ pad: 0, tone: "loud", on: true })).toEqual([
      "color:#000003",
      "display:grid",
      "gap:1px",
      "opacity:1",
    ]);
    // The compound names tone and on: it does not apply to the other tone.
    expect(draw({ pad: 0, on: true })).toEqual([
      "color:#000001",
      "display:grid",
      "gap:1px",
      "opacity:1",
    ]);
  });

  it("puts no element under two classes of one property", () => {
    const names = (
      built(Style.on(h, "div", recipe, { props: { pad: 0, tone: "loud", size: "sm", on: true } }))
        .attrs["class"] ?? ""
    ).split(" ");

    const keys = names.map((name) => /^[A-Za-z]+/.exec(name)?.[0]);

    expect(new Set(keys).size).toBe(keys.length);
  });

  it("writes a dynamic prop's number to the inline style, with its unit", () => {
    expect(
      built(
        Style.on(h, "div", recipe, {
          props: { pad: 12, tone: undefined, size: undefined, on: undefined },
        }),
      ).attrs["style"],
    ).toMatch(/^--y\w+:12px$/);
  });

  it("registers a dynamic property no look reads", () => {
    // Nothing reads `pad`: the recipe lists it, and a view writes it.
    expect(Sheet.css()).toMatch(
      /@property --y\w+\{syntax:"<length>";inherits:true;initial-value:0px\}/,
    );
  });

  it("gives its contract to a caller that has the recipe alone", () => {
    expect(Recipe.part(recipe)).toBe(part);
    expect(thrown(() => untyped(Recipe.part)([""]))).toBe(
      'InvalidValue Recipe.part: [""] is not taken. It takes a recipe made while styles are built. A compiled recipe does not hold its contract: export the contract from the style module that makes it.',
    );
  });
});

describe("the guards", () => {
  it("tell a recipe, a look and a contract from each other, and from what is none", () => {
    const look = ink("#00000c");
    const recipe = Recipe.make(part, { base: look });

    expect(
      [recipe, look, part, {}, [], "a", undefined].map((made) => Recipe.isRecipe(made)),
    ).toEqual([true, false, false, false, false, false, false]);
    expect([recipe, look, part, {}, [], "a", undefined].map((made) => Look.isLook(made))).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect([recipe, look, part, {}, [], "a", undefined].map((made) => Part.isPart(made))).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
  });
});

describe("Recipe.like", () => {
  it("keeps the default of the variant it is like, with its own looks", () => {
    const variant = Recipe.withDefault(Recipe.literals(["a", "b"]), "b");

    const recipe = Recipe.make(part, {
      base: Look.empty,
      variants: { variant: Recipe.like(variant, { a: ink("#00000a"), b: ink("#00000b") }) },
    });

    expect(drawn(built(Style.on(h, "div", recipe, { props: { variant: undefined } })))).toEqual([
      "color:#00000b",
    ]);
    expect(thrown(() => untyped(Recipe.like)(variant, { a: ink("#00000a") }))).toBe(
      "InvalidValue Recipe.like: looks for a is not taken. It takes a look for each case of the variant and no other: a, b.",
    );
  });
});

describe("Recipe.make refuses", () => {
  const a = ink("#0000a1");
  const unlisted = Token.dynamic("recipeTestUnlisted", { unit: "px", initial: 0 });
  const b = ink("#0000b1");

  it.each([
    [
      "two variants that set one key with no compound for both",
      { base: Look.empty, variants: { x: Recipe.flag(a), y: Recipe.flag(b) } },
      'Ambiguous Recipe.make: color: the variant "x" and the variant "y" can both hold and neither says more. One rule owns a key: say what the two draw together in a compound that names the variants of both.',
    ],
    [
      "two compounds that can both apply and name as many variants",
      {
        base: Look.empty,
        variants: { x: Recipe.flag(), y: Recipe.flag(), z: Recipe.flag() },
        compound: {
          xy: { when: { x: true, y: true }, look: a },
          xz: { when: { x: true, z: true }, look: b },
        },
      },
      'Ambiguous Recipe.make: color: the compound "xy" and the compound "xz" can both hold and neither says more. One rule owns a key: say what the two draw together in a compound that names the variants of both.',
    ],
    [
      "two compounds of the same variants and the same cases",
      {
        base: Look.empty,
        variants: { x: Recipe.flag(), y: Recipe.flag() },
        compound: {
          one: { when: { x: true, y: true }, look: a },
          other: { when: { y: true, x: true }, look: b },
        },
      },
      'Ambiguous Recipe.make: color: the compound "one" and the compound "other" can both hold and neither says more. One rule owns a key: say what the two draw together in a compound that names the variants of both.',
    ],
    [
      "a compound that selects no case of its variant",
      {
        base: Look.empty,
        variants: { x: Recipe.flag() },
        compound: { c: { when: { x: "loud" }, look: a } },
      },
      'InvalidValue Recipe.make: compound.c: x: loud is not taken. It is not a case of "x".',
    ],
    [
      "a compound with no when",
      { base: Look.empty, variants: { x: Recipe.flag() }, compound: { c: { when: {}, look: a } } },
      "InvalidValue Recipe.make: compound.c: no when is not taken. A compound names a variant: when selects at least one.",
    ],
    [
      "a compound's looks that leave out a case",
      {
        base: Look.empty,
        variants: { x: Recipe.flag(), v: Recipe.literals(["p", "q"]) },
        compound: { c: { when: { x: true }, by: "v", looks: { p: a } } },
      },
      'InvalidValue Recipe.make: compound.c: looks for p is not taken. looks names every case of "v" and no other: p, q.',
    ],
    [
      "a default that is no case",
      { base: Look.empty, variants: { v: untyped(Recipe.withDefault)({ p: a }, "q") } },
      'InvalidValue Recipe.make: variants.v: "q" is not taken. The default is a case of the variant: p.',
    ],
    [
      "a look that sets what the part writes inline",
      { base: Look.make({ translate: "1px" }) },
      "InvalidValue Recipe.make: base: a look that sets translate is not taken. The part writes these inline, so no class can set them.",
    ],
    [
      "a look that reads a state the part lacks",
      { base: Look.make({ opacity: { rest: 1, "[data-closed]": 0 } }) },
      "InvalidValue Recipe.make: base: a look that reads closed is not taken. This part does not have these facts.",
    ],
    [
      "a dynamic prop named as a variant is",
      {
        base: Look.empty,
        variants: { x: Recipe.flag() },
        dynamic: { x: Token.dynamic("recipeTestX", { unit: "", initial: 0 }) },
      },
      'InvalidValue Recipe.make: dynamic.x: "x" is not taken. It is a variant of this recipe: a prop is a variant or a dynamic property.',
    ],
    [
      "a look that reads a dynamic property the recipe does not list",
      { base: Look.make({ inlineSize: unlisted }) },
      "InvalidValue Recipe.make: base: a look that reads the dynamic recipeTestUnlisted is not taken. A dynamic property is given by the recipe that lists it under `dynamic`: list it there.",
    ],
    [
      "a flag's look that reads one, beside another that is listed",
      {
        base: Look.empty,
        variants: { x: Recipe.flag(Look.make({ inlineSize: unlisted })) },
        dynamic: { other: Token.dynamic("recipeTestOther", { unit: "", initial: 0 }) },
      },
      'InvalidValue Recipe.make: the variant "x": a look that reads the dynamic recipeTestUnlisted is not taken. A dynamic property is given by the recipe that lists it under `dynamic`: list it there.',
    ],
    [
      "one dynamic property under two props",
      { base: Look.empty, dynamic: { one: unlisted, two: unlisted } },
      'InvalidValue Recipe.make: dynamic.two: "two" is not taken. It gives the dynamic property recipeTestUnlisted, which "one" gives: one prop a dynamic property.',
    ],
    [
      "a variant named as a member of every object",
      { base: Look.empty, variants: { toString: Recipe.flag() } },
      'InvalidValue Recipe.make: variants.toString: "toString" is not taken. A variant has another name: this one is a member of every object.',
    ],
    [
      "a compound with by and no when",
      {
        base: Look.empty,
        variants: { v: Recipe.literals(["p", "q"]) },
        compound: { c: { by: "v", looks: { p: a, q: Look.empty } } },
      },
      "InvalidValue Recipe.make: compound.c: by: v with no when is not taken. A compound names more than one variant: give when, or write these looks as the variant's cases.",
    ],
    [
      "a compiled look as its base",
      { base: ["co1"] },
      'InvalidValue Recipe.make: base: ["co1"] is not taken. It takes a look made while styles are built: by Look.make, Look.merge, Look.replace or Token.theme. A compiled look is its classes alone.',
    ],
    [
      "a case named as an object literal names its prototype",
      { base: Look.empty, variants: { x: protoCase } },
      'InvalidValue Recipe.make: variants.x: "__proto__" is not taken. A case has another name: this one is the prototype\'s in an object literal.',
    ],
    [
      // A prop left out is read as the row "undefined": the case would be drawn for it.
      'an optional variant with a case named "undefined"',
      {
        base: Look.empty,
        variants: { x: Recipe.optional(untyped(Object)({ undefined: a, on: b })) },
      },
      'InvalidValue Recipe.make: variants.x: "undefined" is not taken. A case has another name: this one is the row of a prop left out.',
    ],
  ])("%s", (_, definition, refusal) => {
    expect(thrown(() => make(part, definition))).toBe(refusal);
  });

  it.each([
    {
      what: "a compound that selects the case of a variant left out",
      definition: {
        base: Look.empty,
        variants: { v: Recipe.optional({ x: a }) },
        compound: { c: { when: { v: undefined }, look: b } },
      },
      says: 'Recipe.make: compound.c: v: undefined is not taken. It is not a case of "v".',
    },
    {
      what: "a compound by a flag",
      definition: {
        base: Look.empty,
        variants: { f: Recipe.flag(), g: Recipe.flag() },
        compound: { c: { when: { g: true }, by: "f", looks: { true: a, false: b } } },
      },
      says: "Recipe.make: compound.c: by: f is not taken. A flag has one case: write when: { flag: true } and look.",
    },
    {
      what: "a compound with a look for a case its variant does not have",
      definition: {
        base: Look.empty,
        variants: { v: { x: Look.empty, y: Look.empty }, g: Recipe.flag() },
        compound: { c: { when: { g: true }, by: "v", looks: { x: a, y: b, z: a } } },
      },
      says: 'Recipe.make: compound.c: looks for x, y, z is not taken. looks names every case of "v" and no other: x, y.',
    },
  ])("$what, with a sentence that names it", ({ definition, says }) => {
    expect(said(() => make(part, definition))).toBe(says);
  });

  it("two variants that set one key, where a compound says what both draw, compile", () => {
    const recipe = Recipe.make(part, {
      base: Look.empty,
      variants: { x: Recipe.flag(), y: Recipe.flag() },
      compound: { xy: { when: { x: true, y: true }, look: a } },
    });

    expect(drawn(built(Style.on(h, "div", recipe, { props: { x: true, y: true } })))).toEqual([
      "color:#0000a1",
    ]);
    expect(drawn(built(Style.on(h, "div", recipe, { props: { x: true, y: undefined } })))).toEqual(
      [],
    );
  });

  it("more combinations of the variants of one key than a table holds", () => {
    const flags = Object.fromEntries(
      Array.from({ length: 9 }, (_, index) => [`f${index}`, Recipe.flag()]),
    );

    const when = Object.fromEntries(Object.keys(flags).map((name) => [name, true]));

    expect(
      thrown(() =>
        make(part, { base: Look.empty, variants: flags, compound: { all: { when, look: a } } }),
      ),
    ).toBe(
      "TooManyRows The variants f0, f1, f2, f3, f4, f5, f6, f7, f8 decide color together in 512 combinations, and a table holds 256. A compound that names many variants makes a row for every combination of them: name fewer.",
    );
  });

  it("says which limit was passed: a table's rows, or the rows of all the recipe's tables", () => {
    const keys = ["color", "opacity", "zIndex", "order", "flexGrow"] as const;
    const values = ["#0000b1", 0.5, 1, 2, 3] as const;

    // Five tables of 256 rows: each is within a table's limit, and the fifth passes the recipe's.
    const groups = keys.map((key, group) => ({
      key,
      flags: Array.from({ length: 8 }, (_, index) => `g${group}f${index}`),
      look: untyped(Look.make)({ [key]: values[group] }),
    }));

    const definition = (count: number) => ({
      base: Look.empty,
      variants: Object.fromEntries(
        groups.slice(0, count).flatMap(({ flags }) => flags.map((name) => [name, Recipe.flag()])),
      ),
      compound: Object.fromEntries(
        groups
          .slice(0, count)
          .map(({ key, flags, look }) => [
            key,
            { when: Object.fromEntries(flags.map((name) => [name, true])), look },
          ]),
      ),
    });

    expect(said(() => make(part, definition(4)))).toBe("nothing");
    expect(said(() => make(part, definition(5)))).toBe(
      "The tables of this recipe hold 1280 rows together, and a recipe holds 1024: the table of the variants g4f0, g4f1, g4f2, g4f3, g4f4, g4f5, g4f6, g4f7, which decide flexGrow, is the one that passes it. A compound that names many variants makes a row for every combination of them: name fewer.",
    );

    const nine = Object.fromEntries(
      Array.from({ length: 9 }, (_, index) => [`f${index}`, Recipe.flag()]),
    );

    expect(
      said(() =>
        make(part, {
          base: Look.empty,
          variants: nine,
          compound: {
            all: {
              when: Object.fromEntries(Object.keys(nine).map((name) => [name, true])),
              look: a,
            },
          },
        }),
      ),
    ).toBe(
      "The variants f0, f1, f2, f3, f4, f5, f6, f7, f8 decide color together in 512 combinations, and a table holds 256. A compound that names many variants makes a row for every combination of them: name fewer.",
    );
  });
});

// A theme is inherited: `Token.theme` on an element sets a token for every element inside it.
// So a key the contract refuses a caller reads a token of a group `Token.vars` made only where
// the contract lists the group, and one of a group `Token.local` made anywhere.
describe("a key the contract refuses, and the tokens it reads", () => {
  const open = Token.vars("recipeTestOpen", { ink: "#000001", size: "1px" });
  const own = Token.local("recipeTestOwn", { ink: "#000002" });
  const through = Token.local("recipeTestThrough", { ink: open.ink });
  const follows = Token.vars("recipeTestFollows", { ink: open.ink });
  const shadowOf = (color: Css.Value<"color">) => Css.shadow({ spread: "1px", color });
  const granted = Part.make("granted", facts, { deny: ["boxShadow"], tokens: [open] });

  const grantedFollows = Part.make("grantedFollows", facts, {
    deny: ["boxShadow"],
    tokens: [follows],
  });

  const plain = Token.vars("recipeTestPlain", { ink: "#000003" });
  const grantedPlain = Part.make("grantedPlain", facts, { deny: ["boxShadow"], tokens: [plain] });
  const second = Token.vars("recipeTestSecond", { size: "2px" });
  const page = Token.consts("recipeTestPage", { ink: "#000004", size: "3px" });
  const pageFollows = Token.consts("recipeTestPageFollows", { ink: open.ink });
  const listed = Part.make("listed", Part.noFacts, { allow: ["opacity"] });

  it.each([
    [
      "a refused key that reads an inherited token",
      () => Recipe.make(part, { base: Look.make({ boxShadow: shadowOf(open.ink) }) }),
      'Recipe.make: base: boxShadow reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "one that reads it through a local token's default",
      () => Recipe.make(part, { base: Look.make({ boxShadow: shadowOf(through.ink) }) }),
      'Recipe.make: base: boxShadow reads recipeTestThrough.ink, which reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "one that reads it through the default of a group the contract lists",
      () => Recipe.make(grantedFollows, { base: Look.make({ boxShadow: shadowOf(follows.ink) }) }),
      'Recipe.make: base: boxShadow reads recipeTestFollows.ink, which reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "a local token the recipe sets to an inherited one: the key is no caller's",
      () => make(part, { base: Token.theme(own, { ink: open.ink }) }),
      'Recipe.make: base: --recipeTestOwn.ink reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      // The contract lists the group the key reads, and the recipe itself sets that token to
      // one of a group it does not list: an element around sets what the key draws.
      "a token of a listed group that the recipe's own theme sets to an inherited one",
      () =>
        Recipe.make(grantedFollows, {
          base: Look.merge(
            Token.theme(follows, { ink: Css.mix(open.ink, 50, "#ffffff") }),
            Look.make({ boxShadow: shadowOf(follows.ink) }),
          ),
        }),
      'Recipe.make: base: boxShadow reads recipeTestFollows.ink, which reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "the same where a case of a variant is the theme",
      () =>
        Recipe.make(grantedPlain, {
          base: Look.make({ boxShadow: shadowOf(plain.ink) }),
          variants: { lit: Recipe.flag(Token.theme(plain, { ink: open.ink })) },
        }),
      'Recipe.make: base: boxShadow reads recipeTestPlain.ink, which reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "a case of a variant, named by its variant",
      () =>
        Recipe.make(part, {
          base: Look.empty,
          variants: { lit: Recipe.flag(Look.make({ boxShadow: shadowOf(open.ink) })) },
        }),
      'Recipe.make: the variant "lit": boxShadow reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "every key but the allowed, under an allow list",
      () => make(listed, { base: Look.make({ color: open.ink }) }),
      'Recipe.make: base: color reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "a key of a pseudo-element the contract does not list",
      () => make(part, { base: Look.make({ "::before": { color: open.ink } }) }),
      'Recipe.make: base: ::before.color reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
    [
      "keyframes, which no contract leaves a caller",
      () =>
        make(part, {
          base: animated({
            animationName: Motion.keyframes({ from: { color: open.ink }, to: { color: "#000" } }),
          }),
        }),
      'Recipe.make: base: animationName reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen".',
    ],
  ])("refuses %s", (_, run, sentence) => {
    expect(said(run)).toBe(
      `${sentence} A theme of a group made by Token.vars reaches every element inside the one it is set on: list the group in the contract's tokens, make it with Token.local, whose theme stays on its element, or with Token.consts, which takes no theme.`,
    );
  });

  it.each([
    [
      "a refused key that reads a token of a group the contract lists",
      () => Recipe.make(granted, { base: Look.make({ boxShadow: shadowOf(open.ink) }) }),
    ],
    [
      "a refused key that reads a local token",
      () => Recipe.make(part, { base: Look.make({ boxShadow: shadowOf(own.ink) }) }),
    ],
    [
      "a key the contract leaves a caller, which a caller sets anyway",
      () => Recipe.make(part, { base: Look.make({ color: open.ink, rowGap: open.size }) }),
    ],
    [
      "a refused key that reads a token of Token.consts, under the strictest contract",
      () =>
        Recipe.make(Part.make("part", Part.noFacts, { allow: [] }), {
          base: Look.make({ color: page.ink, rowGap: page.size }),
        }),
    ],
    [
      "a theme of a listed group to a value that reads no other group",
      () =>
        Recipe.make(grantedPlain, {
          base: Look.merge(
            Token.theme(plain, { ink: "#000005" }),
            Look.make({ boxShadow: shadowOf(plain.ink) }),
          ),
        }),
    ],
  ])("takes %s", (_, run) => {
    expect(thrown(run)).toBe("nothing");
  });

  it("refuses a token of Token.consts whose default reads an inherited one", () => {
    expect(
      thrown(() =>
        Recipe.make(part, { base: Look.make({ boxShadow: shadowOf(pageFollows.ink) }) }),
      ),
    ).toBe(
      'Exposed Recipe.make: base: boxShadow reads recipeTestPageFollows.ink, which reads recipeTestOpen.ink, and its contract refuses the key to a caller and does not list the group "recipeTestOpen". A theme of a group made by Token.vars reaches every element inside the one it is set on: list the group in the contract\'s tokens, make it with Token.local, whose theme stays on its element, or with Token.consts, which takes no theme.',
    );
  });

  // A build stops at its first refusal: one that named a group a run was a build a group.
  it("names every group the recipe's refused keys read, in one refusal", () => {
    const strict = Part.make("strict", Part.noFacts, { allow: [] });

    const run = () =>
      make(strict, {
        base: Look.make({ color: open.ink }),
        variants: { wide: Recipe.flag(Look.make({ rowGap: second.size })) },
      });

    expect(said(run)).toContain(
      'does not list the group "recipeTestOpen". The refused keys of this recipe read "recipeTestSecond" too.',
    );
  });

  // A contract that lists a group of the label the key reads, which is another group of it:
  // the sentence says so, and where each was made (round tokens1: it said the contract did not
  // list "palette", for a contract that listed a palette).
  it("names the group the contract lists and the one of its label a key reads, by place", () => {
    const listedTone = Token.vars("recipeTestAlike", { ink: "#000007" });
    const ownTone = Token.vars("recipeTestAlike", { ink: "#000008" });
    const lists = Part.make("lists", facts, { deny: ["boxShadow"], tokens: [listedTone] });

    expect(
      said(() => make(lists, { base: Look.make({ boxShadow: shadowOf(ownTone.ink) }) })),
    ).toMatch(
      /^Recipe\.make: base: boxShadow reads recipeTestAlike\.ink, and its contract refuses the key to a caller and does not list its group: the contract lists the recipeTestAlike made in recipe\.test\.ts:(\d+), and the key reads the recipeTestAlike made in recipe\.test\.ts:(?!\1)\d+, another group of that label\. Read a token of the group the contract lists, or list this one\. A theme of a group made by Token\.vars/,
    );
    // The types refuse the override too (test/types/exposed.ts): here the run says it.
    expect(
      said(() => untyped(Part.override)(lists, Token.theme(ownTone, { ink: "#000009" }))),
    ).toMatch(
      /^Part\.override: a look that sets --recipeTestAlike\.ink is not taken\. This contract refuses these keys\. It lists the recipeTestAlike made in recipe\.test\.ts:(\d+), and the look themes the recipeTestAlike made in recipe\.test\.ts:(?!\1)\d+, another group of that label: theme the one the contract lists\.$/,
    );
  });

  // The types follow a read to a theme of the look only where the look themes the token's own
  // group (test/types/exposed.ts, round tokens2): the build does the same.
  it("follows a read to the recipe's theme of the token's own group, not of another of its label", () => {
    const listed = Token.vars("recipeTestFollowed", { ink: "#000021" });
    const other = Token.vars("recipeTestFollowed", { ink: "#000022" });
    const fixed = Token.consts("recipeTestFollowedPage", { ink: "#000023" });
    const lists = Part.make("lists", facts, { deny: ["color"], tokens: [listed] });

    expect(
      said(() =>
        Recipe.make(lists, {
          base: Look.merge(
            Token.theme(other, { ink: fixed.ink }),
            Look.make({ color: listed.ink }),
          ),
        }),
      ),
    ).toBe("nothing");
    expect(
      said(() =>
        make(lists, {
          base: Look.merge(
            Token.theme(listed, { ink: other.ink }),
            Look.make({ color: listed.ink }),
          ),
        }),
      ),
    ).toMatch(
      /^Recipe\.make: base: color reads recipeTestFollowed\.ink, which reads recipeTestFollowed\.ink, and its contract refuses the key to a caller and does not list its group: the contract lists the recipeTestFollowed made in recipe\.test\.ts:(\d+), and the key reads the recipeTestFollowed made in recipe\.test\.ts:(?!\1)\d+, another group of that label\./,
    );
  });

  // Round tokens2 read this program (T3 of round tokens1) as one the build takes and the types
  // refuse. The build refuses it too: the theme of the other group is a key the contract refuses
  // a caller, and it reads a group the contract does not list. The types refuse it with the
  // group's name (test/types/exposed.ts holds the taken form, whose theme reads Token.consts).
  it("refuses a theme of another group of a listed label to a group the contract does not list", () => {
    const listed = Token.vars("recipeTestSecret", { ink: "#000024" });
    const other = Token.vars("recipeTestSecret", { ink: "#000025" });
    const secret = Token.vars("recipeTestSecretOther", { ink: "#000026" });
    const lists = Part.make("lists", facts, { deny: ["color"], tokens: [listed] });

    expect(
      said(() =>
        make(lists, {
          base: Look.merge(
            Token.theme(other, { ink: secret.ink }),
            Look.make({ color: listed.ink }),
          ),
        }),
      ),
    ).toMatch(
      /^Recipe\.make: base: --recipeTestSecret\.ink reads recipeTestSecretOther\.ink, and its contract refuses the key to a caller and does not list the group "recipeTestSecretOther"\./,
    );
  });

  it("Token.consts takes no theme, and no contract lists it", () => {
    expect(said(() => untyped(Token.theme)(page, { ink: "#000006" }))).toBe(
      "Token.theme(recipeTestPage): a group made by Token.consts is not taken. Such a group takes no theme. Make it with Token.vars, or with Token.local for one element's own.",
    );
    expect(thrown(() => untyped(Part.make)("k", Part.noFacts, { tokens: [page] }))).toBe(
      "InvalidValue Part.make: the group recipeTestPage is not taken. tokens takes the groups a theme sets. A group made by Token.consts takes none, and every recipe reads it as it is.",
    );
  });

  it("is thrown as Refusal.Exposed, with the token and the way to it", () => {
    let caught: unknown;

    try {
      Recipe.make(part, { base: Look.make({ boxShadow: shadowOf(through.ink) }) });
    } catch (cause) {
      caught = cause;
    }

    expect(caught).toBeInstanceOf(Refusal.Exposed);
    expect(caught).toMatchObject({
      where: "Recipe.make: base: boxShadow",
      token: "recipeTestOpen.ink",
      through: ["recipeTestThrough.ink"],
    });
  });
});
