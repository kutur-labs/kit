import * as Look from "@kutur-kit/strict-css/Look";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
// What a test of a component sees with the plugin in the Vitest config: compiled style modules,
// and looks of its own made where it needs one.
import { expect, it } from "vitest";

import { card, fill, half } from "./looks.css.ts";

it("imports a style module as its compiled exports", () => {
  expect(card).toMatch(/^co\d\w{5} di\d\w{5}$/);
  expect(fill).toMatch(/^\^/);
});

it("makes a look inside a test, under the name the compiled look of the same content has", () => {
  expect(Look.make({ opacity: 0.5 })).toBe(half);
});

it("finds in Sheet.css() a rule for every class of a compiled look", () => {
  const css = Sheet.css();
  // A compiled look is its classes, as text.
  const classes = JSON.stringify(card).replaceAll('"', "").split(" ");

  expect(classes).toHaveLength(2);
  expect(classes.filter((name) => !css.includes(`.${name}{`))).toEqual([]);
});
