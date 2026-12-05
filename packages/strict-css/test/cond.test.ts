// What each condition is in the stylesheet. A condition is its text, so a look with one branch
// is drawn and the rule's selector and the rules around it are read back.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import { said, thrown } from "./thrown.ts";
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
    [Cond.print, "@media print{&{opacity:0}}"],
    [Cond.not(Cond.print), "@media not print{&{opacity:0}}"],
    [Cond.focus, "&:where(:focus){opacity:0}"],
    [Cond.invalid, "&:where(:invalid){opacity:0}"],
    [Cond.visited, "&:where(:visited){opacity:0}"],
    [Cond.odd, "&:where(:nth-child(odd)){opacity:0}"],
    [Cond.even, "&:where(:nth-child(even)){opacity:0}"],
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

  // A ring says more than the focus, and the focus more than the focus within: each rule comes
  // after the one it says more than, whatever order the keys were written in.
  it("orders the focus conditions by what each implies", () => {
    const look = Look.make({
      outlineStyle: {
        [Cond.focusVisible]: "solid",
        rest: "none",
        [Cond.focus]: "dashed",
        [Cond.focusWithin]: "dotted",
      },
    });

    expect(Sheet.css(look).replaceAll(`.${classOf(look)}`, "&")).toContain(
      "&{outline-style:none}&:where(:focus-within){outline-style:dotted}&:where(:focus){outline-style:dashed}&:where(:focus-visible){outline-style:solid}",
    );
  });

  it("takes two branches that never hold together, and refuses a conjunction of them", () => {
    const make = untyped(Look.make);

    expect(
      thrown(() =>
        Look.make({
          color: { [Cond.odd]: "#000", [Cond.even]: "#111" },
          opacity: { [Cond.focusVisible]: 1, [Cond.not(Cond.focus)]: 0 },
        }),
      ),
    ).toBe("nothing");
    expect(
      [":nth-child(odd)&:nth-child(even)", ":focus-visible&!:focus", "!:focus-within&:focus"].map(
        (cond) => thrown(() => make({ opacity: { rest: 1, [cond]: 0 } })),
      ),
    ).toEqual([
      "Unreachable Look.make: opacity",
      "Unreachable Look.make: opacity",
      "Unreachable Look.make: opacity",
    ]);
    // The focus beside the hover is two conditions of which neither says more.
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.focus]: 0, [Cond.hover]: 0.5 } }))).toBe(
      "Ambiguous Look.make: opacity",
    );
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

  // A condition is text, and the types have no list of the marks made. What reads a mark is
  // held to one when the style module runs, as `Cond.within` holds its arguments in the types.
  it.each([
    [
      "a mark nobody made",
      "~within(condTestNobody)",
      'No mark is named "condTestNobody": a condition that reads a mark is made from the mark, by Cond.within, Cond.beside, Cond.has or Cond.minInlineSize.',
    ],
    [
      "a container nobody marked",
      "~min-inline-size(condTestNobody):30rem",
      'No mark is named "condTestNobody": a condition that reads a mark is made from the mark, by Cond.within, Cond.beside, Cond.has or Cond.minInlineSize.',
    ],
    [
      "a state the marked element's part lacks",
      "~within(condTestRow[data-closed])",
      'The marked element has no state "closed": give its facts to Cond.mark.',
    ],
    [
      "that state through Cond.has, negated",
      "~has(condTestRow![data-closed])",
      'The marked element has no state "closed": give its facts to Cond.mark.',
    ],
    [
      "a value of @supports that Cond.supports did not make",
      "@supports:color:anything",
      "A @supports condition is made by Cond.supports.",
    ],
  ])("a condition typed by hand: %s", (_, cond, takes) => {
    expect(said(() => make({ opacity: { rest: 1, [cond]: 0 } }))).toBe(
      `a condition: ${JSON.stringify(cond)} is not taken. ${takes}`,
    );
  });

  it("takes a state the marked element has, typed by hand as Cond.within writes it", () => {
    expect(Cond.within(row, "[data-open]")).toBe("~within(condTestRow[data-open])");
    expect(thrown(() => make({ opacity: { rest: 1, "~within(condTestRow[data-open])": 0 } }))).toBe(
      "nothing",
    );
  });
});
