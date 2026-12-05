// What each condition is in the stylesheet. A condition is its text, so a look with one branch
// is drawn and the rule's selector and the rules around it are read back.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import { thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const row = Cond.mark("condTestRow", Part.facts({ states: { open: true } }));

// The rule a branch is written as, with the class left out: `&` stands for it.
const ruleOf = (cond: string): string => {
  // One branch under a condition made by `Cond`, whose literal type this helper widens.
  const look: Look.Any = untyped(Look.make)({ opacity: { rest: 1, [cond]: 0 } });
  const name = classOf(look);
  const css = Sheet.css(look);

  return css
    .slice(css.indexOf("{opacity:1}") + 11, -1)
    .replaceAll(`.${name}`, "&")
    .replaceAll(/M[a-z]{5}0/g, "MARK");
};

describe("a condition", () => {
  it.each([
    [Cond.hover, "&:where(:hover){opacity:0}"],
    [Cond.not(Cond.disabled), "&:where(:not(:disabled)){opacity:0}"],
    [Cond.hidden, "&:where([hidden]){opacity:0}"],
    [Cond.aria("selected", "true"), '&:where([aria-selected="true"]){opacity:0}'],
    [Cond.and(Cond.hover, Cond.hoverable), "@media (hover:hover){&:where(:hover){opacity:0}}"],
    [Cond.reducedMotion, "@media (prefers-reduced-motion:reduce){&{opacity:0}}"],
    [Cond.not(Cond.reducedMotion), "@media not (prefers-reduced-motion:reduce){&{opacity:0}}"],
    [Cond.dark, "@media (prefers-color-scheme:dark){&{opacity:0}}"],
    [Cond.minWidth("37.5rem"), "@media (min-width:37.5rem){&{opacity:0}}"],
    [Cond.not(Cond.minWidth("600px")), "@media not (min-width:600px){&{opacity:0}}"],
    [Cond.minResolution("2dppx"), "@media (min-resolution:2dppx){&{opacity:0}}"],
    [Cond.starting, "@starting-style{&{opacity:0}}"],
    [Cond.supports("cornerShape", "squircle"), "@supports (corner-shape:squircle){&{opacity:0}}"],
    [
      Cond.supports("animationTimeline", Css.scroll(), { as: "scroll" }),
      "@supports (animation-timeline:scroll()){&{opacity:0}}",
    ],
    [
      Cond.and(Cond.forcedColors, Cond.minWidth("40rem")),
      "@media (forced-colors:active){@media (min-width:40rem){&{opacity:0}}}",
    ],
    [Cond.within(row), "&:where(.MARK *){opacity:0}"],
    [Cond.within(row, Cond.hover), "&:where(.MARK:hover *){opacity:0}"],
    [Cond.within(row, "[data-open]"), "&:where(.MARK[data-open] *){opacity:0}"],
    [Cond.beside(row, Cond.checked), "&:where(.MARK:checked~*,:has(~.MARK:checked)){opacity:0}"],
    [Cond.has(row, Cond.not(Cond.empty)), "&:where(:has(.MARK:not(:empty))){opacity:0}"],
    [Cond.not(Cond.within(row)), "&:where(:not(.MARK *)){opacity:0}"],
    [Cond.minInlineSize(row, "30rem"), "@container MARK (min-inline-size:30rem){&{opacity:0}}"],
  ])("%s is %s", (cond, rule) => {
    expect(ruleOf(cond)).toBe(rule);
  });

  it("names the marked element as the container a query reads", () => {
    const look = Look.make({ opacity: { rest: 1, [Cond.minInlineSize(row, "20rem")]: 0 } });

    expect(Sheet.css(look)).toMatch(/\.(M[a-z]{5}0)\{container-name:\1\}/);
  });

  it("puts a state of a part in the look's facts: nothing draws it alone", () => {
    const facts = Part.facts({ states: { open: true, side: ["top"] } });

    expect(facts.states.open).toBe("[data-open]");
    expect(facts.states.side.top).toBe("[data-side=top]");
    expect(ruleOfOn(facts.states.side.top)).toBe('&:where([data-side="top"]){opacity:0}');
  });
});

// A state needs a part: the branch is drawn through an override of a contract with the state.
const ruleOfOn = (cond: string): string => {
  const part = Part.make(Part.facts({ states: { open: true, side: ["top"] } }), {});

  const override = String(
    untyped(Part.override)(part, untyped(Look.make)({ opacity: { rest: 1, [cond]: 0 } })),
  );

  const css: string = untyped(Sheet.css)(override);

  return css.slice(css.indexOf("{opacity:1}") + 11, -1).replaceAll(`.${override}`, "&");
};

describe("Cond refuses, when a style module runs", () => {
  const mark = untyped(Cond.mark);
  const supports = untyped(Cond.supports);
  const make = untyped(Look.make);

  it.each([
    ["a mark's name that is no identifier", () => mark("my row"), "InvalidValue Cond.mark"],
    [
      "a property that is none",
      () => supports("colour", "red"),
      "InvalidValue Cond.supports(colour)",
    ],
    [
      "a keyword the property does not take",
      () => supports("display", "griddy"),
      "InvalidValue Cond.supports(display)",
    ],
    [
      "one name for two values of a property",
      () => {
        supports("animationTimeline", Css.scroll(), { as: "condTestTwice" });
        supports("animationTimeline", Css.scroll("nearest", "inline"), { as: "condTestTwice" });
      },
      "InvalidValue Cond.supports(animationTimeline)",
    ],
    [
      "the negation of @starting-style",
      () => make({ opacity: { rest: 1, "!@starting-style": 0 } }),
      "InvalidValue a condition",
    ],
    [
      "a width with a trailing dot",
      () => make({ opacity: { rest: 1, "@min-width:1.rem": 0 } }),
      "InvalidValue a condition",
    ],
    [
      "a mark read in a query of the page",
      () => make({ opacity: { rest: 1, "~within(condTestRow@hover)": 0 } }),
      "InvalidValue a condition",
    ],
  ])("%s", (_, run, refusal) => {
    expect(thrown(run)).toBe(refusal);
  });
});
