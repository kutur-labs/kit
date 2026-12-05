// Contracts and overrides: what `Part.override` compiles to, what a contract's expression lets
// through at runtime, and what `Part` refuses when a style module runs.
import { describe, expect, it } from "vitest";

import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Style from "../src/Style.ts";
import * as Token from "../src/Token.ts";
import { built, h } from "./h.ts";
import { said, thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const tone = Token.vars("partTestTone", { base: "#000" });

const other = Token.vars("partTestOther", { base: "#000" });

const facts = Part.facts({ states: { open: true }, writes: ["translate"] });

const ringed = Part.make(facts, { deny: ["boxShadow"], tokens: [tone], pseudos: ["::before"] });

const narrow = Part.make(facts, { allow: ["color", "paddingInline"] });

const recipeOf = <R extends Part.Rule>(part: Part.Part<"open", "translate", R>) =>
  Recipe.make(part, { base: Look.make({ color: "#000001", boxShadow: "none" }) });

const override = (part: Part.Any, look: Look.Any): string =>
  String(untyped(Part.override)(part, look));

// An override the types would refuse for this recipe, given as a cast gives it.
const draw = (recipe: Recipe.Any | Look.Any, given: string) =>
  built(untyped(Style.on)(h, "div", recipe, { override: given }));

describe("Part.override", () => {
  it("is one class a longhand, in the layer above every recipe's", () => {
    const corner = Part.override(ringed, Look.make({ paddingInline: "1px", color: "#000002" }));

    expect(classOf(corner)).toMatch(/^Oco\w+ Opde\w+ Opds\w+$/);
    expect(Sheet.css(corner)).toMatch(
      /^@layer sc,so;@layer so\{\.Oco\w+\{color:#000002\}\.Opde\w+\{padding-inline-end:1px\}\.Opds\w+\{padding-inline-start:1px\}\}$/,
    );
  });

  it("goes after the recipe's classes on the element it is given to", () => {
    const recipe = recipeOf(ringed);
    const corner = Part.override(ringed, Look.make({ color: "#000002" }));

    const classes = (
      built(Style.on(h, "div", recipe, { override: corner })).attrs["class"] ?? ""
    ).split(" ");

    expect(classes.at(-1)).toBe(classOf(corner));
    expect(classes).toHaveLength(3);
  });

  it.each([
    ["a key the contract denies", ringed, () => Look.make({ boxShadow: "none" })],
    ["a key the part writes inline", ringed, () => Look.make({ translate: "1px" })],
    [
      "keyframes",
      ringed,
      () => Look.make({ animationName: Look.keyframes({ from: { opacity: 0 } }) }),
    ],
    [
      "a pseudo-element the contract does not list",
      ringed,
      () => Look.make({ "::after": { content: Css.str("") } }),
    ],
    [
      "a listed pseudo-element's keyframes",
      ringed,
      () => Look.make({ "::before": { animationName: Look.keyframes({ to: { opacity: 0 } }) } }),
    ],
    [
      "a token group the contract does not list",
      ringed,
      () => Token.theme(other, { base: "#111" }),
    ],
    ["a key an allow list leaves out", narrow, () => Look.make({ display: "grid" })],
    [
      "a state the part lacks",
      ringed,
      () => Look.make({ opacity: { rest: 1, "[data-closed]": 0 } }),
    ],
  ])("refuses %s", (_, part, look) => {
    expect(thrown(() => override(part, look()))).toBe("InvalidValue Part.override");
  });

  it("takes what the contract leaves: a listed group's theme, a listed pseudo-element, a state of the part", () => {
    expect(
      thrown(() =>
        Part.override(
          ringed,
          Look.mergeAll(
            Token.theme(tone, { base: "#111" }),
            Look.make({ "::before": { content: Css.str(""), boxShadow: "none" } }),
            Look.make({ opacity: { rest: 1, [facts.states.open]: 0 } }),
          ),
        ),
      ),
    ).toBe("nothing");
    expect(
      thrown(() => Part.override(narrow, Look.make({ paddingInlineStart: 0, color: "#111" }))),
    ).toBe("nothing");
  });
});

describe("a contract at runtime", () => {
  // An override made for a looser contract, given to a stricter one: what a cast lets through
  // the types, and what a library compiled by another build could hold.
  const loose = Part.make(facts, {});
  const shadow = override(loose, Look.make({ boxShadow: "none" }));
  const ink = override(loose, Look.make({ color: "#000003" }));

  it("refuses an override that sets a denied key, and takes one that does not", () => {
    expect(thrown(() => draw(recipeOf(ringed), shadow))).toBe(
      `StyleError Denied {"override":"${shadow}"}`,
    );
    expect(thrown(() => draw(recipeOf(ringed), `${ink} ${shadow}`))).toBe(
      `StyleError Denied {"override":"${ink} ${shadow}"}`,
    );
    expect(draw(recipeOf(ringed), ink).attrs["class"]).toContain(ink);
  });

  it("refuses, under an allow list, every key not listed", () => {
    expect(thrown(() => draw(recipeOf(narrow), shadow))).toContain("StyleError Denied");
    expect(draw(recipeOf(narrow), ink).attrs["class"]).toContain(ink);
  });

  it("refuses a class of a recipe given as an override", () => {
    // `opacity`'s class starts with the letters `op`: no class of a recipe starts as an
    // override's does.
    const recipeClass = classOf(Look.make({ opacity: 0.5 }));

    expect(recipeClass).toMatch(/^op\d/);
    expect(thrown(() => draw(recipeOf(ringed), recipeClass))).toContain("StyleError Denied");
  });

  it.each([
    ["a trailing space", (name: string) => `${name} `],
    ["text after the class", (name: string) => `${name} card`],
    [
      "one longhand twice",
      (name: string) => `${name} ${override(loose, Look.make({ color: "#000004" }))}`,
    ],
  ])("refuses %s", (_, from) => {
    expect(thrown(() => draw(recipeOf(ringed), from(ink)))).toContain("StyleError Denied");
  });

  // An override's text is read for a longhand set twice once, and remembered where it had none.
  it("draws an override again, and refuses one with a longhand twice again", () => {
    const twice = `${ink} ${override(loose, Look.make({ color: "#000006" }))}`;

    expect(draw(recipeOf(ringed), ink).attrs["class"]).toContain(ink);
    expect(draw(recipeOf(ringed), ink).attrs["class"]).toContain(ink);
    expect(thrown(() => draw(recipeOf(ringed), twice))).toContain("StyleError Denied");
    expect(thrown(() => draw(recipeOf(ringed), twice))).toContain("StyleError Denied");
    // Remembered for its longhands alone: a contract that refuses its key still does.
    expect(draw(recipeOf(Part.make(facts, {})), shadow).attrs["class"]).toContain(shadow);
    expect(thrown(() => draw(recipeOf(ringed), shadow))).toContain("StyleError Denied");
  });

  it("refuses an override that reads a dynamic property: no recipe gives its number", () => {
    const wide = Token.dynamic("partTestWide", { unit: "px", initial: 0 });

    expect(said(() => override(ringed, Look.make({ inlineSize: wide })))).toBe(
      "Part.override: a look that reads the dynamic partTestWide is not taken. An override reads no dynamic property: its number is the recipe's to give.",
    );
  });

  it("refuses every override on a look, which has no contract", () => {
    expect(thrown(() => draw(Look.make({ display: "grid" }), ink))).toContain("StyleError Denied");
  });
});

describe("Part.narrow and Style.compose", () => {
  const own = Part.override(ringed, Look.make({ position: "absolute" }));
  const narrowed = Part.narrow(ringed, own);
  const recipe = recipeOf(ringed);

  it("joins a wrapper's override and its caller's", () => {
    const given = Part.override(narrowed, Look.make({ color: "#000005" }));

    expect(
      built(Style.on(h, "div", recipe, { override: Style.compose(own, given) })).attrs["class"],
    ).toContain(`${classOf(own)} ${classOf(given)}`);
    expect(Style.compose(own, undefined)).toBe(own);
  });

  it("refuses, for the narrowed contract, the keys the wrapper sets", () => {
    expect(thrown(() => override(narrowed, Look.make({ position: "relative" })))).toBe(
      "InvalidValue Part.override",
    );
    expect(thrown(() => override(narrowed, Look.make({ boxShadow: "none" })))).toBe(
      "InvalidValue Part.override",
    );
  });

  it("refuses at runtime a caller's override of a key the wrapper set", () => {
    const clash = override(ringed, Look.make({ position: "relative" }));

    expect(thrown(() => draw(recipe, `${classOf(own)} ${clash}`))).toContain("StyleError Denied");
  });

  it("refuses what is no override", () => {
    expect(thrown(() => untyped(Part.narrow)(ringed, "card"))).toBe("InvalidValue Part.narrow");
  });
});

describe("Part.make and Part.facts refuse", () => {
  const make = untyped(Part.make);

  it.each([
    ["both deny and allow", () => make(facts, { deny: ["color"], allow: ["color"] })],
    ["a group in deny", () => make(facts, { deny: ["paddingInline"] })],
    ["a key the part writes, in allow", () => make(facts, { allow: ["translate"] })],
    ["animationName in allow", () => make(facts, { allow: ["animationName"] })],
    ["a token group given by name", () => make(facts, { tokens: ["partTestTone"] })],
    ["what is no facts", () => make({}, {})],
  ])("%s", (_, run) => {
    expect(thrown(run)).toBe("InvalidValue Part.make");
  });

  it("a state that is no data-* name, and a write that is no longhand", () => {
    const of = untyped(Part.facts);

    expect(thrown(() => of({ states: { "Is Open": true } }))).toBe("InvalidValue Part.facts");
    expect(thrown(() => of({ writes: ["paddingInline"] }))).toBe("InvalidValue Part.facts");
  });
});
