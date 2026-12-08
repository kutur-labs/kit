import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
// What a test of a component sees with the plugin in the Vitest config: compiled style modules,
// and looks of its own made where it needs one.
import { expect, it } from "vitest";

import { card, chip, faint, half } from "./looks.css.ts";

// A string an expected value has in place of one it matches.
const like = (pattern: RegExp): string =>
  // SAFETY: an asymmetric matcher stands where the expected value has the string it matches.
  expect.stringMatching(pattern) as string;

it("imports a style module as its compiled exports", () => {
  expect(card).toEqual([like(/^co\d\w{5} di\d\w{5}$/)]);
  expect(faint).toMatch(/^Oop\d\w{5}$/);
  // A recipe is its tables, and the expression of its contract.
  expect(chip).toEqual([
    like(/^co\d\w{5} di\d\w{5}$/),
    /^(?:O(?:op)\d[\da-z]*(?: (?!$)|$))+$/,
    { quiet: false },
    [[["quiet"], { false: "", true: like(/^ op\d\w{5}$/) }]],
  ]);
});

it("makes a look inside a test, under the names the compiled look of the same content has", () => {
  expect(Look.make({ opacity: 0.5 })).toEqual(half);
});

it("draws a compiled recipe, and refuses a prop that is no case of it", () => {
  expect(Style.htmlClass(chip, { quiet: true }).tokens.join(" ")).toMatch(/^co\w+ di\w+ op\w+$/);
  // SAFETY: a prop the types refuse, as JavaScript gives it.
  expect(() => Style.htmlClass(chip, { quiet: "loud" as never })).toThrow(/UnknownCase/);
});

it("finds in Sheet.css() a rule for every class of a compiled look", () => {
  const css = Sheet.css();
  // A compiled look is its classes in a list of one.
  const classes = JSON.stringify(card).slice(2, -2).split(" ");

  expect(classes).toHaveLength(2);
  expect(classes.filter((name) => !css.includes(`.${name}{`))).toEqual([]);
});

it("gives Sheet.css(look) the rules of the compiled module that made the look", () => {
  expect(Sheet.css(half)).toContain("{opacity:.5}");
  expect(Sheet.css(Look.make({ cursor: "grab" }))).toMatch(/^@layer sc\{\.cu\w+\{cursor:grab\}\}$/);
});

// A compiled module's rules are text, which names no property: the plugin gives the classes of
// each module it compiled beside them. `Sheet.classes()` was empty here.
it("lists in Sheet.classes() every class of a compiled look, with what it declares", () => {
  const known = new Map(Sheet.classes().map((each) => [each.className, each]));
  const [color = "", display = ""] = JSON.stringify(card).slice(2, -2).split(" ");

  expect(known.get(color)).toEqual({
    className: color,
    property: "color",
    pseudo: "",
    override: false,
  });
  expect(known.get(display)?.property).toBe("display");
  // A compiled override is its classes, as text.
  expect(known.get(JSON.stringify(faint).slice(1, -1))).toMatchObject({
    property: "opacity",
    override: true,
  });
  // A class drawn for a prop of a recipe is one too.
  expect(Style.htmlClass(chip, { quiet: true }).tokens.filter((name) => !known.has(name))).toEqual(
    [],
  );
});
