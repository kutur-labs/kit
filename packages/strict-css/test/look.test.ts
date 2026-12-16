// What a look compiles to, and what `Look` refuses when a style module runs. The types refuse
// the same programs first (test/types); a refusal here is what a cast or JavaScript meets, so
// each refused call is given behind a cast.
import { pipe } from "effect";
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import { constructed } from "../src/internal/table.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as Token from "../src/Token.ts";
import { animated, size } from "./animated.ts";
import { said, thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const focused = Cond.focusVisible;

const forced = Cond.forcedColors;

const sm = Cond.minWidth("40rem");

const md = Cond.minWidth("48rem");

const lg = Cond.minWidth("64rem");

const make = untyped(Look.make);

const sides = Part.facts({ states: { side: ["top", "bottom"] } });

describe("a field", () => {
  it("is one class, with its value where no branch holds and a rule a branch", () => {
    const ring = Look.make({ columnRuleWidth: { rest: "2px", [focused]: "3px" } });
    const name = classOf(ring);

    expect(name).toMatch(/^crw\d[\da-z]{5}$/);
    expect(Sheet.css(ring)).toBe(
      `@layer sc{.${name}{column-rule-width:2px}.${name}:where(:focus-visible){column-rule-width:3px}}`,
    );
  });

  it("writes a nested branch under both conditions, after the branch it is nested in", () => {
    const ring = Look.make({
      columnRuleWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "3px" } },
    });

    const name = classOf(ring);

    expect(Sheet.css(ring)).toBe(
      `@layer sc{.${name}{column-rule-width:2px}@media (forced-colors:active){.${name}{column-rule-width:1px}.${name}:where(:focus-visible){column-rule-width:3px}}}`,
    );
  });

  it("is the same class and the same rules in any key order", () => {
    const one = Look.make({
      columnRuleWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "3px" } },
    });

    const other = Look.make({
      columnRuleWidth: { [forced]: { [focused]: "3px", rest: "1px" }, rest: "2px" },
    });

    expect(classOf(other)).toBe(classOf(one));
  });

  it("writes widths narrow to wide, whatever order they are keyed in", () => {
    const stack = Look.make({ gap: { [lg]: "4rem", rest: "1rem", [sm]: "2rem", [md]: "3rem" } });
    const name = classOf(stack);

    expect(Sheet.css(stack)).toBe(
      `@layer sc{.${name}{gap:1rem}@media (width>=40rem){.${name}{gap:2rem}}@media (width>=48rem){.${name}{gap:3rem}}@media (width>=64rem){.${name}{gap:4rem}}}`,
    );
  });

  it("takes two branches that overlap where a third is exactly both", () => {
    const look = Look.make({
      opacity: { rest: 1, [focused]: 0.9, [forced]: 0.8, [Cond.and(focused, forced)]: 0.7 },
    });

    const css = Sheet.css(look);

    // The branch for both is written last: it says more than either.
    expect(css.indexOf("opacity:.7")).toBeGreaterThan(css.indexOf("opacity:.9"));
    expect(css.indexOf("opacity:.7")).toBeGreaterThan(css.indexOf("opacity:.8"));
  });

  it("takes two branches that overlap where one excludes the other", () => {
    expect(
      thrown(() =>
        Look.make({
          opacity: { rest: 1, [focused]: 0.9, [Cond.and(forced, Cond.not(focused))]: 0.8 },
        }),
      ),
    ).toBe("nothing");
  });

  it.each([
    [
      "two branches that can both hold where neither says more",
      { columnRuleWidth: { rest: "2px", [forced]: "1px", [focused]: "3px" } },
      'Ambiguous Look.make: columnRuleWidth: "@forced-colors" and ":focus-visible" can both hold and neither says more. Nest one in the other, or make one exclude the other with Cond.not.',
    ],
    [
      "two widths of two units",
      { gap: { rest: 0, [Cond.minWidth("40rem")]: "1rem", [Cond.minWidth("700px")]: "2rem" } },
      'Ambiguous Look.make: gap: "@min-width:40rem" and "@min-width:700px" can both hold and neither says more. Nest one in the other, or make one exclude the other with Cond.not.',
    ],
    [
      "one condition written twice",
      { gap: { rest: 0, [md]: { rest: "1rem", [sm]: "2rem" } } },
      'InvalidValue Look.make: gap: the branches "@min-width:48rem" and "@min-width:40rem&@min-width:48rem" is not taken. They are one condition: write one branch.',
    ],
    [
      "a condition typed by hand",
      { color: { rest: "#000", ":hovre": "#111" } },
      'InvalidValue a condition: ":hovre" is not taken. It is no condition of Cond: a condition is made by that module.',
    ],
    [
      "a conjunction that never holds",
      { color: { rest: "#000", [focused]: { [Cond.not(focused)]: "#111" } } },
      'Unreachable Look.make: color never draws: the branch ":focus-visible&!:focus-visible" holds for no element: it has ":focus-visible" and its negation.',
    ],
    [
      "a field of rest alone",
      { color: { rest: "#000" } },
      "InvalidValue Look.make: color: branches with rest alone is not taken. A field with one value is written without branches.",
    ],
    [
      "a number not written as JavaScript prints it",
      { inlineSize: "1.rem" },
      'InvalidValue inlineSize: "1.rem" is not taken. 1.rem is not a number as JavaScript prints it: write 1rem. It takes a length, a size, an autoSize, "auto", "stretch", "min-content", "max-content", "fit-content".',
    ],
    [
      "a number with an exponent",
      { inlineSize: "1e3px" },
      'InvalidValue inlineSize: "1e3px" is not taken. It takes a length, a size, an autoSize, "auto", "stretch", "min-content", "max-content", "fit-content".',
    ],
    [
      "a value below 0 for a key that reads none",
      { inlineSize: "-1rem" },
      'InvalidValue inlineSize: "-1rem" is not taken. It takes 0 or more.',
    ],
    [
      "a group beside one of its longhands",
      { paddingInline: 0, paddingInlineStart: 0 },
      'InvalidValue Look.make: the key "paddingInlineStart" is not taken. Two keys of this look set it: a group and one of its longhands. Write the longhands.',
    ],
    [
      "a property left out on purpose",
      { padding: 0 },
      'InvalidValue Look.make: the key "padding" is not taken. Write paddingBlock and paddingInline.',
    ],
    [
      "one side's border in one key",
      { borderBlockEnd: "1px solid" },
      'InvalidValue Look.make: the key "borderBlockEnd" is not taken. Write borderBlockEndWidth, borderBlockEndStyle, borderBlockEndColor.',
    ],
    [
      "a deprecated property, which names the one that replaced it",
      { clip: "auto" },
      'InvalidValue Look.make: the key "clip" is not taken. Write clipPath: clip is deprecated, and clipPath with Css.inset or Css.rect cuts the same rectangle.',
    ],
    [
      "a property under its prefixed name",
      { WebkitLineClamp: 2 },
      'InvalidValue Look.make: the key "WebkitLineClamp" is not taken. Write lineClamp.',
    ],
    [
      "a token written as a key",
      { "--tone.base": "#000" },
      'InvalidValue Look.make: the key "--tone.base" is not taken. A token is assigned by Token.theme: Look.merge(look, Token.theme(group, values)).',
    ],
  ])("refuses %s", (_, fields, refusal) => {
    expect(thrown(() => make(fields))).toBe(refusal);
  });

  // Each way a branch holds for no element is said in its own words: with one check off, the
  // next one would still refuse the branch, and say something else of it.
  it.each([
    [
      "a condition with its negation",
      { color: { rest: "#000", [focused]: { [Cond.not(focused)]: "#111" } } },
      'Look.make: color never draws: the branch ":focus-visible&!:focus-visible" holds for no element: it has ":focus-visible" and its negation.',
    ],
    [
      "two values of one state",
      { color: { rest: "#000", [sides.states.side.top]: { [sides.states.side.bottom]: "#111" } } },
      'Look.make: color never draws: the branch "[data-side=top]&[data-side=bottom]" holds for no element: it has two states of which an element has one at most, or is at least one size and under a smaller one.',
    ],
    [
      "at least one width and under a narrower one",
      { color: { rest: "#000", [md]: { [Cond.not(sm)]: "#111" } } },
      'Look.make: color never draws: the branch "@min-width:48rem&!@min-width:40rem" holds for no element: it has two states of which an element has one at most, or is at least one size and under a smaller one.',
    ],
  ])("says of %s why the branch never draws", (_, fields, sentence) => {
    expect(said(() => make(fields))).toBe(sentence);
  });

  it("refuses a seventh level of branches and takes six", () => {
    const nest = (conds: ReadonlyArray<string>): object | string =>
      conds.reduceRight<object | string>((inside, cond) => ({ [cond]: inside }), "1px");

    const six = [Cond.rtl, Cond.dark, Cond.coarse, forced, focused, Cond.checked];

    expect(thrown(() => make({ inlineSize: nest(six) }))).toBe("nothing");
    expect(thrown(() => make({ inlineSize: nest([...six, Cond.first]) }))).toBe(
      "InvalidValue Look.make: inlineSize: branches nested seven levels is not taken. Branches nest six levels at most: join conditions with Cond.and.",
    );
  });
});

// `Css.lightDark` follows `colorScheme`, which a region of the page sets, and `Cond.dark` the
// system's setting alone: a color under `Cond.dark` would draw the light scheme's in a dark
// region of a light page (test/browser/queries.test.ts draws both).
describe("a color by color scheme", () => {
  const schemed =
    "A color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone.";

  it.each([
    [
      "a look",
      () => make({ color: { rest: "#000000", [Cond.dark]: "#ffffff" } }),
      "Look.make: color",
      '"@dark"',
    ],
    [
      "a look, under the light scheme and a state",
      () =>
        make({
          color: {
            rest: "#000000",
            [Cond.hover]: { [Cond.not(Cond.dark)]: "#ffffff", rest: "#000001" },
          },
        }),
      "Look.make: color",
      '":hover&!@dark"',
    ],
    [
      "a token's default",
      () =>
        untyped(Token.vars)("lookTestSchemed", {
          ink: { rest: "#000000", [Cond.dark]: Css.rgb(1, 2, 3) },
        }),
      "Token.vars: lookTestSchemed.ink",
      '"@dark"',
    ],
  ])("is refused under Cond.dark in %s", (_, made, where, branch) => {
    expect(thrown(made)).toBe(
      `InvalidValue ${where}: a color in the branch ${branch} is not taken. ${schemed}`,
    );
  });

  it("is refused in a branch of Css.when", () => {
    expect(thrown(() => untyped(Css.when)([[Cond.dark, "#ffffff"]], "#000000"))).toBe(
      `InvalidValue Css.when: a color in the branch "@dark" is not taken. ${schemed}`,
    );
  });

  it("takes a value of another kind under Cond.dark, and Css.lightDark for a color", () => {
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.dark]: 0.8 } }))).toBe("nothing");
    expect(thrown(() => make({ color: Css.lightDark("#000000", "#ffffff") }))).toBe("nothing");
  });
});

describe("a group", () => {
  it("is one class where one field sets all of its longhands", () => {
    const look = Look.make({ paddingInline: "1rem" });

    expect(Sheet.css(look)).toBe(`@layer sc{.${classOf(look)}{padding-inline:1rem}}`);
  });

  it("is kept as its other longhands where one is replaced", () => {
    const look = Look.replace(
      Look.make({ paddingInline: "1rem" }),
      Look.make({ paddingInlineStart: "2rem" }),
    );

    expect(Sheet.css(look)).toMatch(
      /^@layer sc\{\.pde\w+\{padding-inline-end:1rem\}\.pds\w+\{padding-inline-start:2rem\}\}$/,
    );
  });
});

describe("Look.merge and Look.replace", () => {
  const ink = Look.make({ color: "#111" });
  const paper = Surface.decor({ fill: "#eee" });

  it("draws both looks' classes, in one order whichever is given first", () => {
    // A decor holds no text: the look beside it sets no color.
    const grid = Look.make({ display: "grid" });

    expect(classOf(Look.merge(grid, paper))).toBe(classOf(Look.merge(paper, grid)));
    expect(classOf(Look.merge(grid, paper)).split(" ")).toEqual(
      [classOf(grid), classOf(paper)].sort(),
    );
    expect(classOf(Look.merge(grid, paper, Look.empty))).toBe(classOf(Look.merge(grid, paper)));
  });

  it("refuses to merge fewer than two looks: Look.merge has no piped form", () => {
    expect(thrown(() => untyped(Look.merge)(ink))).toBe(
      "InvalidValue Look.merge: one look is not taken. It takes two or more looks, and has no piped form.",
    );
    expect(thrown(() => untyped(Look.merge)())).toBe(
      "InvalidValue Look.merge: no look is not taken. It takes two or more looks, and has no piped form.",
    );
  });

  it("replaces, piped, as its data-first form does, and refuses what that refuses", () => {
    const loud = Look.make({ color: "#222" });

    expect(classOf(pipe(ink, Look.replace(loud)))).toBe(classOf(Look.replace(ink, loud)));
    // The look piped is the one replaced, not the one that replaces.
    expect(classOf(pipe(ink, Look.replace(loud)))).toBe(classOf(loud));
    expect(thrown(() => pipe(ink, untyped(Look.replace)(paper)))).toBe(
      "InvalidValue Look.replace: a look that sets backgroundColor, contrast, surface is not taken. The look replaced does not set these keys: add them with Look.merge.",
    );
  });

  it("replaces a key with every branch of it", () => {
    const hovering = Look.make({ color: { rest: "#111", [Cond.hover]: "#222" } });
    const flat = Look.replace(hovering, Look.make({ color: "#333" }));

    expect(Sheet.css(flat)).toBe(`@layer sc{.${classOf(flat)}{color:#333}}`);
  });

  it("merges the fields of one pseudo-element and refuses one of them set twice", () => {
    const before = Look.make({ "::before": { content: Css.str("") } });
    const sized = Look.make({ "::before": { inlineSize: "1rem" } });

    expect(classOf(Look.merge(before, sized)).split(" ")).toHaveLength(2);
    expect(thrown(() => untyped(Look.merge)(before, before))).toBe(
      "InvalidValue Look.merge: looks that both set ::before.content is not taken. It takes looks that share no key: Look.replace says which one is drawn.",
    );
  });

  it.each([
    [
      "a key both looks set",
      () => untyped(Look.merge)(ink, ink),
      "InvalidValue Look.merge: looks that both set color is not taken. It takes looks that share no key: Look.replace says which one is drawn.",
    ],
    [
      "a longhand of a group the other look sets",
      () =>
        untyped(Look.merge)(Look.make({ paddingInline: 0 }), Look.make({ paddingInlineEnd: 0 })),
      "InvalidValue Look.merge: looks that both set paddingInlineEnd is not taken. It takes looks that share no key: Look.replace says which one is drawn.",
    ],
    [
      "a replacement of a key the look does not set",
      () => untyped(Look.replace)(ink, paper),
      "InvalidValue Look.replace: a look that sets backgroundColor, contrast, surface is not taken. The look replaced does not set these keys: add them with Look.merge.",
    ],
    [
      "what is no look",
      () => untyped(Look.merge)(ink, ["co1"]),
      'InvalidValue Look.merge: ["co1"] is not taken. It takes a look made while styles are built: by Look.make, Look.merge, Look.replace or Token.theme. A compiled look is its classes alone.',
    ],
  ])("refuses %s", (_, run, refusal) => {
    expect(thrown(run)).toBe(refusal);
  });
});

describe("a look that reads a fact of a part", () => {
  const facts = Part.facts({ states: { open: true }, vars: { anchorWidth: "length" } });

  it("is nothing a view can draw alone: a recipe draws it, on a part with the fact", () => {
    expect(Array.isArray(Look.make({ opacity: { rest: 0, [facts.states.open]: 1 } }))).toBe(false);
    expect(Array.isArray(Look.make({ inlineSize: facts.vars.anchorWidth }))).toBe(false);
    expect(Array.isArray(Look.make({ opacity: 0 }))).toBe(true);
  });
});

describe("a pseudo-element", () => {
  it("is drawn for the first line and a list's marker, each under its own class", () => {
    const look = Look.make({
      "::first-line": { color: "#ffffff" },
      "::marker": { color: "#0068d6" },
    });

    const [first = "", second = ""] = classOf(look).split(" ");
    const css = Sheet.css(look);

    expect(css).toContain(`::marker{color:#0068d6}`);
    expect(css).toContain(`::first-line{color:#fff}`);
    expect([first, second].every((name) => css.includes(`.${name}::`))).toBe(true);
  });

  it("takes a merged look of its own keys, transitions beside its fields (round c1)", () => {
    const look = Look.make({
      "::details-content": Look.merge(
        Motion.transitions(Motion.move("blockSize", Motion.calmed("200ms"))),
        Look.make({ blockSize: "0px", overflowBlock: "clip" }),
      ),
    });

    expect(Sheet.css(look)).toMatch(/::details-content\{block-size:0px\}/);
    expect(Sheet.css(look)).toMatch(/::details-content\{transition-property:block-size\}/);
  });

  it("takes a highlight's color from a Surface alone (round c1 C17)", () => {
    expect(thrown(() => untyped(Look.make)({ "::selection": { color: "#ffffff" } }))).toBe(
      'InvalidValue Look.make: ::selection: the key "color" is not taken. The engine draws the pseudo-element in colors of its own the build does not read: give it a Surface\'s look, Surface.own({ fill, ink }), whose ink the build reads on its fill.',
    );
    expect(() =>
      Look.make({
        "::selection": Surface.own({ label: "lookSelection", fill: "#0068d6", ink: "#ffffff" }),
      }),
    ).not.toThrow();
  });

  // Round c3 K2b: #767676 is 4.54:1 on the input's white, and was drawn on the file button's
  // rgb(239, 239, 239) in Chromium at 3.95:1, rgb(233, 233, 237) in Firefox at 3.75:1 and in
  // WebKit's dark at 2.95:1 (scratchpad/verify-c3-sound measure2.out.txt).
  it.each(["::file-selector-button", "::picker(select)", "::search-text", "::spelling-error"])(
    "takes the color of %s from a Surface alone (round c3 K2b)",
    (pseudo) => {
      expect(thrown(() => untyped(Look.make)({ [pseudo]: { color: "#767676" } }))).toBe(
        `InvalidValue Look.make: ${pseudo}: the key "color" is not taken. The engine draws the pseudo-element in colors of its own the build does not read: give it a Surface's look, Surface.own({ fill, ink }), whose ink the build reads on its fill.`,
      );
    },
  );

  it("refuses a look of a color alone given to the file input's button", () => {
    expect(
      thrown(() =>
        Look.make({ "::file-selector-button": untyped(Look.make)({ color: "#767676" }) }),
      ),
    ).toBe(
      'InvalidValue Look.make: ::file-selector-button: the key "color" is not taken. The engine draws the pseudo-element in colors of its own the build does not read: give it a Surface\'s look, Surface.own({ fill, ink }), whose ink the build reads on its fill.',
    );
  });

  it("draws a file input's button with a Surface", () => {
    expect(() =>
      Look.make({
        "::file-selector-button": Surface.own({
          label: "lookFileButton",
          fill: "#ffffff",
          ink: "#171717",
        }),
      }),
    ).not.toThrow();
  });
});

describe("Token.theme", () => {
  const tone = Token.vars("lookTestTone", { base: "#000", on: "#fff" });

  it("is a look of one class a token, which merges with a look that reads the group", () => {
    const themed = Look.merge(
      Token.theme(tone, { base: "#123456" }),
      Look.make({ color: tone.base }),
    );

    const css = Sheet.css(themed);

    expect(classOf(themed).split(" ")).toHaveLength(2);
    expect(css).toMatch(/\.X[a-z]{7}\d\w+\{(--x\w+):#123456\}/);
    // The declaration reads the custom property the theme sets.
    expect(css).toContain(`color:var(${/\{(--x\w+):#123456\}/.exec(css)?.[1] ?? "none"})`);
  });

  it("refuses a token the group lacks, and a value that reads the token it sets", () => {
    const theme = untyped(Token.theme);

    expect(thrown(() => theme(tone, { nope: "#000" }))).toBe(
      'InvalidValue Token.theme: "nope" is not taken. The group has base, on.',
    );
    expect(thrown(() => theme(tone, { base: Css.mix(tone.base, 50, "#fff") }))).toBe(
      "SelfReference A theme sets lookTestTone.base to a value that reads lookTestTone.base. A custom property that reads itself has no value.",
    );
  });

  it("refuses two themes that set tokens in a circle once they are one look, by merge or by replace", () => {
    const ring = Token.vars("lookTestRing", { a: "#111111", b: "#222222" });
    const aFromB = Token.theme(ring, { a: ring.b });
    const bFromA = Token.theme(ring, { b: ring.a });

    const said =
      "SelfReference A theme sets lookTestRing.a to a value that reads lookTestRing.b, which reads lookTestRing.a. A custom property that reads itself has no value.";

    expect(thrown(() => Look.merge(aFromB, bFromA))).toBe(said);
    expect(
      thrown(() => Look.replace(Look.merge(aFromB, Token.theme(ring, { b: "#333333" })), bFromA)),
    ).toBe(said);
    // Each alone, and two that read each other one way only, are looks.
    expect(
      classOf(Look.merge(aFromB, Token.theme(ring, { b: "#333333" }))).split(" "),
    ).toHaveLength(2);
  });

  it("refuses a theme that sets no token, and a pseudo-element with no field", () => {
    expect(said(() => untyped(Token.theme)(tone, {}))).toBe(
      "Token.theme(lookTestTone): an object of no key is not taken. A theme sets a token: it takes an object of at least one token and its value.",
    );
    expect(said(() => untyped(Look.make)({ "::before": {} }))).toBe(
      "Look.make: ::before: no field is not taken. A pseudo-element has a field: give it one, or leave it out.",
    );
  });

  // `--a: var(--b); --b: var(--a)` on one element leaves both with no value.
  it("refuses tokens of one theme that read each other, and says the way", () => {
    const theme = untyped(Token.theme);

    expect(said(() => theme(tone, { base: tone.on, on: Css.mix(tone.base, 50, "#fff") }))).toBe(
      "A theme sets lookTestTone.base to a value that reads lookTestTone.on, which reads lookTestTone.base. A custom property that reads itself has no value.",
    );
    // One token read by another is no cycle.
    expect(thrown(() => theme(tone, { base: tone.on }))).toBe("nothing");
  });

  // A token whose default reads a token is read with that default as its fallback: a theme of
  // the token read to it reads itself where no element sets the other (round tokens2: refused as
  // SC114 past 32 steps by a build that drew text with it, and not at all by one that did not).
  it("refuses a theme that reads itself through another token's default", () => {
    const derived = Token.vars("lookTestDerived", { fg: tone.base });
    const twice = Token.vars("lookTestTwice", { fg: derived.fg });

    expect(thrown(() => untyped(Token.theme)(tone, { base: derived.fg }))).toBe(
      "SelfReference A theme sets lookTestTone.base to a value that reads lookTestDerived.fg, which reads lookTestTone.base. A custom property that reads itself has no value.",
    );
    expect(thrown(() => untyped(Token.theme)(tone, { base: twice.fg }))).toBe(
      "SelfReference A theme sets lookTestTone.base to a value that reads lookTestTwice.fg, which reads lookTestDerived.fg, which reads lookTestTone.base. A custom property that reads itself has no value.",
    );
    // A token the theme reads whose default reads no token of the group is no cycle.
    expect(thrown(() => untyped(Token.theme)(derived, { fg: tone.base }))).toBe("nothing");
  });
});

describe("Look.keyframes", () => {
  it("is a value of animationName, written once with the look that names it", () => {
    const appear = animated({
      animationName: Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
      animationDuration: "200ms",
    });

    expect(Sheet.css(appear)).toMatch(
      /animation-name:(k\w+)\}.*@keyframes \1\{from\{opacity:0\}to\{opacity:1\}\}$/,
    );
  });

  it("refuses a branch in a frame", () => {
    const frames = untyped(Motion.keyframes);

    expect(thrown(() => frames({ from: { opacity: { rest: 0, [focused]: 1 } } }))).toBe(
      "InvalidValue Motion.keyframes: from: opacity: branches is not taken. A frame holds values, never branches: a condition has no meaning inside an animation.",
    );
  });

  it("takes a stop from 0% to 100%, and refuses one past the animation's end", () => {
    const frames = untyped(Motion.keyframes);

    expect(
      thrown(() => {
        Motion.keyframes({
          "0%": { opacity: 0 },
          "37.5%": { opacity: 0.5 },
          "100%": { opacity: 1 },
        });
      }),
    ).toBe("nothing");
    expect(
      ["150%", "100.5%", "101%", "-1%", "050%"].map((stop) => said(() => frames({ [stop]: {} }))),
    ).toEqual(
      ["150%", "100.5%", "101%", "-1%", "050%"].map(
        (stop) =>
          `Motion.keyframes: "${stop}" is not taken. A stop is "from", "to" or a percentage from 0% to 100%, with an object of at least one key and its value.`,
      ),
    );
  });

  // `from` is 0% and `to` is 100%: both would be in the rule, and their order would decide.
  it("refuses one stop written twice, a stop that sets nothing and keyframes with no stop", () => {
    const frames = untyped(Motion.keyframes);

    expect(
      [
        { from: { opacity: 0 }, "0%": { opacity: 1 } },
        { to: { opacity: 0 }, "100%": { opacity: 1 } },
        {},
        { from: {} },
      ].map((given) => said(() => frames(given))),
    ).toEqual([
      'Motion.keyframes: a frame for "from" and one for "0%" is not taken. They are one stop: write one.',
      'Motion.keyframes: a frame for "to" and one for "100%" is not taken. They are one stop: write one.',
      'Motion.keyframes: keyframes with no stop is not taken. Keyframes have a stop: "from", "to" or a percentage from 0% to 100%.',
      'Motion.keyframes: "from" is not taken. A stop is "from", "to" or a percentage from 0% to 100%, with an object of at least one key and its value.',
    ]);
  });
});

describe("branches of one field", () => {
  // The rules of branches of which none says more are written by the text of their conditions,
  // so one field is one text, and one class, in any key order.
  it("are written in one order, whatever order the keys were written in", () => {
    const one = Look.make({
      columnRuleStyle: { rest: "none", [focused]: "solid", [forced]: "solid" },
    });

    const other = Look.make({
      columnRuleStyle: { [forced]: "solid", rest: "none", [focused]: "solid" },
    });

    const name = classOf(one);

    expect(classOf(other)).toBe(name);
    expect(Sheet.css(one)).toBe(
      `@layer sc{.${name}{column-rule-style:none}.${name}:where(:focus-visible){column-rule-style:solid}@media (forced-colors:active){.${name}{column-rule-style:solid}}}`,
    );
  });

  it("take two values of one state, which no element has at once", () => {
    const sided = (other: string) => () => {
      make({ color: { rest: "#000001", "[data-side=top]": "#000002", [other]: "#000003" } });
    };

    expect(thrown(sided("[data-side=bottom]"))).toBe("nothing");
    // A value of another state can hold at once, and neither branch says more.
    expect(thrown(sided("[data-align=end]"))).toBe(
      'Ambiguous Look.make: color: "[data-side=top]" and "[data-align=end]" can both hold and neither says more. Nest one in the other, or make one exclude the other with Cond.not.',
    );
  });

  it("refuse a conjunction that names one literal twice", () => {
    expect(said(() => make({ color: { rest: "#000001", ":hover&:hover": "#000002" } }))).toContain(
      'it names ":hover" twice',
    );
  });
});

describe("rules under one query", () => {
  it("share the query's block across classes, each class's rules in its own order", () => {
    const wide = Look.make({ gap: { rest: "1px", [md]: "2px" } });
    const tall = Look.make({ rowGap: { rest: "3px", [md]: "4px" } });

    // One class's rules stay in its order: the wide rule after the pressed rule, as the class
    // holds them, so it is in a second block of the query and not moved before the pressed rule.
    const both = Look.make({
      opacity: { rest: 1, [md]: 0.9, [Cond.active]: { rest: 0.8, [md]: 0.7 } },
    });

    const [a, b, c] = [classOf(wide), classOf(tall), classOf(both)];

    expect(Sheet.css(wide, tall, both)).toBe(
      `@layer sc{.${a}{gap:1px}.${b}{row-gap:3px}.${c}{opacity:1}@media (width>=48rem){.${a}{gap:2px}.${b}{row-gap:4px}}.${c}:where(:active){opacity:.8}@media (width>=48rem){.${c}{opacity:.9}.${c}:where(:active){opacity:.7}}}`,
    );
  });

  // A rule under two queries holds them as one sorted list, the color scheme's first; it is
  // written inside the block of the query the rules before it are under, which is the width.
  it("write a rule under two queries inside the block of the query beside it", () => {
    const price = Look.make({
      fontSize: { rest: size("1rem"), [md]: { rest: size("2rem"), [Cond.dark]: size("2.5rem") } },
    });

    const gap = Look.make({ gap: { rest: "1px", [md]: { rest: "2px", [Cond.dark]: "3px" } } });

    const [p, g] = [classOf(price), classOf(gap)];

    expect(Sheet.css(price, gap)).toBe(
      `@layer sc{.${p}{font-size:1rem}.${g}{gap:1px}@media (width>=48rem){.${p}{font-size:2rem}.${g}{gap:2px}@media (prefers-color-scheme:dark){.${p}{font-size:2.5rem}.${g}{gap:3px}}}}`,
    );
  });

  // A class's rule under the color scheme alone stands among the blocks of another class, whose
  // rules under the width and under both are the longer run: the scheme's block is written twice.
  it("write a block of a query again where the rules beside it share another", () => {
    const ink = Look.make({ opacity: { rest: 1, [Cond.dark]: 0.5 } });

    const price = Look.make({
      fontSize: { rest: size("1rem"), [md]: { rest: size("2rem"), [Cond.dark]: size("2.5rem") } },
    });

    const [i, p] = [classOf(ink), classOf(price)];

    expect(Sheet.css(ink, price)).toBe(
      `@layer sc{.${p}{font-size:1rem}.${i}{opacity:1}@media (width>=48rem){.${p}{font-size:2rem}@media (prefers-color-scheme:dark){.${p}{font-size:2.5rem}}}@media (prefers-color-scheme:dark){.${i}{opacity:.5}}}`,
    );
  });
});

describe("a composed value", () => {
  // A browser drops the declaration of a curve whose x coordinates are outside 0 and 1: the
  // element would be drawn with no easing and nothing would say so.
  it("refuses an easing curve whose x coordinates are outside 0 and 1", () => {
    const curve = untyped(Css.cubicBezier);

    expect(said(() => curve(2, 0, 0.5, 1))).toBe(
      "Css.cubicBezier: 2 is not taken. The first and the third number are x coordinates, from 0 to 1.",
    );
    expect(said(() => curve(0.2, 0, -0.1, 1))).toBe(
      "Css.cubicBezier: -0.1 is not taken. The first and the third number are x coordinates, from 0 to 1.",
    );
    // The y coordinates overshoot as they like.
    expect(
      Sheet.css(animated({ animationTimingFunction: Css.cubicBezier(0.2, -2, 1, 3) })),
    ).toContain("cubic-bezier(.2,-2,1,3)");
  });

  it("refuses a share of a mix outside 0 to 100", () => {
    const mix = untyped(Css.mix);

    expect(said(() => mix("#000", 120, "#fff"))).toBe(
      "Css.mix: 120 is not taken. The share is a number from 0 to 100.",
    );
  });
});

// Round c1: a key removed from `constructed` was caught by type tests alone. Each key a
// constructor writes is refused by a look when the module runs too, with what writes it, in a
// look's fields and a pseudo-element's.
describe("a key a constructor writes", () => {
  // A value of each key's kind, so the refusal is of the key and not of its value.
  const values: ReadonlyArray<readonly [RegExp, string]> = [
    [/^background/, "#000000"],
    [/^outline/, "2px"],
    [/^(?:transition|animation)/, "150ms"],
    [/^colorScheme$/, "dark"],
    [/^speak$/, "always"],
    [/^speakAs$/, "normal"],
  ];

  const valueOf = (key: string): string =>
    values.find(([pattern]) => pattern.test(key))?.[1] ?? "none";

  // The keys of the spec's table, written out: a key removed from `constructed` removed its own
  // case when the cases were read from it (round c2: transitionDelay survived the suite).
  const listed = [
    "animationComposition",
    "animationDelay",
    "animationDirection",
    "animationDuration",
    "animationFillMode",
    "animationIterationCount",
    "animationName",
    "animationPlayState",
    "animationRangeEnd",
    "animationRangeStart",
    "animationTimeline",
    "animationTimingFunction",
    "backgroundAttachment",
    "backgroundBlendMode",
    "backgroundClip",
    "backgroundColor",
    "backgroundImage",
    "backgroundOrigin",
    "backgroundPosition",
    "backgroundRepeat",
    "backgroundSize",
    "colorScheme",
    "forcedColorAdjust",
    "maskBorderOutset",
    "maskBorderRepeat",
    "maskBorderSlice",
    "maskBorderSource",
    "maskBorderWidth",
    "maskClip",
    "maskComposite",
    "maskImage",
    "maskMode",
    "maskOrigin",
    "maskPosition",
    "maskRepeat",
    "maskSize",
    "outlineColor",
    "outlineOffset",
    "outlineStyle",
    "outlineWidth",
    "speak",
    "speakAs",
    "transitionBehavior",
    "transitionDelay",
    "transitionDuration",
    "transitionProperty",
    "transitionTimingFunction",
  ];

  it("holds the keys of the spec's table, no more and no fewer", () => {
    expect(Object.keys(constructed).sort()).toEqual(listed);
  });

  // SAFETY: a record of the keys above and their sentences, read by its keys as text.
  const sentences = constructed as Readonly<Record<string, string>>;

  it.each(listed.map((key) => [key, sentences[key]]))(
    "%s is refused in a look and in a pseudo-element",
    (key, by) => {
      const said = `It ${by}.`;

      expect(thrown(() => untyped(Look.make)({ [key]: valueOf(key) }))).toBe(
        `InvalidValue Look.make: the key ${JSON.stringify(key)} is not taken. ${said}`,
      );
      // A pseudo-element takes a surface's look, which the sentence of a fill names (round neon
      // M7).
      expect(thrown(() => untyped(Look.make)({ "::before": { [key]: valueOf(key) } }))).toBe(
        `InvalidValue Look.make: ::before: the key ${JSON.stringify(key)} is not taken. ${said}${
          key.startsWith("background")
            ? ' A pseudo-element takes a surface\'s look as its value: "::before": Look.merge(Surface.decor({ fill }), Look.make({ content })).'
            : ""
        }`,
      );
    },
  );
});

// Round c2: run messages printed the keys of a value's internals and the classes of a look.
describe("what a message names a value by", () => {
  it("names a token, a value Css made and a look by what they are", () => {
    const fx = Token.vars("lookTestNamed", { fade: 1 });
    const merged = Look.merge(Look.make({ color: "#171717" }), Look.make({ display: "block" }));

    expect(thrown(() => untyped(Look.make)({ opacity: fx.fade }))).toMatch(
      /^InvalidValue Look\.make: opacity: a token is not taken\./,
    );
    expect(thrown(() => untyped(Look.make)({ opacity: Css.minus(1, 0.5) }))).toMatch(
      /^InvalidValue Look\.make: opacity: a value Css made is not taken\./,
    );
    expect(thrown(() => untyped(Look.make)({ color: "#171717", on: [merged] }))).toMatch(
      /^InvalidValue Look\.make: on: \[a look\] is not taken\./,
    );
  });
});
