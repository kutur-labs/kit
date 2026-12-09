// What each condition is in the stylesheet. A condition is its text, so a look with one branch
// is drawn and the rule's selector and the rules around it are read back.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import { implied } from "../src/internal/cond.ts";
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

describe("a language and a direction", () => {
  it("refuses a tag that is none, and an element whose text runs both ways", () => {
    expect(said(() => ruleOf(":lang(1e)"))).toMatch(/^a condition: ":lang\(1e\)" is not taken\./);
    expect(said(() => ruleOf(":lang()"))).toMatch(/^a condition: ":lang\(\)" is not taken\./);
    expect(
      [":lang(x)", ":lang(i-klingon)", ":lang(en_US)"].map((key) => said(() => ruleOf(key))),
    ).toEqual(["nothing", "nothing", "nothing"]);
    expect(said(() => ruleOf(":lang(fr-çà)"))).toMatch(/is not taken\./);
    expect(said(() => ruleOf(untyped(Cond.and)(Cond.ltr, Cond.rtl)))).toMatch(
      /holds for no element/,
    );
  });
});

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
    [Cond.odd, "&:where(:nth-child(odd)){opacity:0}"],
    [Cond.ltr, "&:where(:dir(ltr)){opacity:0}"],
    [Cond.lang("zh-Hant"), "&:where(:lang(zh-Hant)){opacity:0}"],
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
    [
      Cond.and(Cond.hover, Cond.hoverable, Cond.not(Cond.disabled), Cond.not(Cond.checked)),
      "@media (hover:hover){&:where(:not(:checked):not(:disabled):hover){opacity:0}}",
    ],
    [Cond.focusVisibleWithin, "&:where(:has(:focus-visible)){opacity:0}"],
    [Cond.not(Cond.focusVisibleWithin), "&:where(:not(:has(:focus-visible))){opacity:0}"],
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

  // A browser draws a few colors on a visited link and hides every other property of the rule,
  // so that no page learns where its reader has been: a branch for one under another key is a
  // rule no browser applies.
  it("draws :visited for the keys a browser draws there, and refuses it under any other", () => {
    const make = untyped(Look.make);

    const visited = Look.make({
      color: { rest: "#00e", [Cond.visited]: "#551a8b" },
      borderColor: { rest: "#00e", [Cond.visited]: "#551a8b" },
    });

    expect(Sheet.css(visited)).toMatch(/\.co\w+:where\(:visited\)\{color:#551a8b\}/);
    expect(Sheet.css(visited)).toMatch(/:where\(:visited\)\{border-color:#551a8b\}/);
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.visited]: 0 } }))).toBe(
      'InvalidValue Look.make: opacity: the branch ":visited" is not taken. A browser draws color, backgroundColor, borderColor, outlineColor, columnRuleColor, caretColor, textDecorationColor, textEmphasisColor, fill and stroke on a visited link, and no other property.',
    );
    expect(
      thrown(() =>
        make({ display: { rest: "block", [Cond.and(Cond.hover, Cond.visited)]: "none" } }),
      ),
    ).toBe(
      'InvalidValue Look.make: display: the branch ":hover&:visited" is not taken. A browser draws color, backgroundColor, borderColor, outlineColor, columnRuleColor, caretColor, textDecorationColor, textEmphasisColor, fill and stroke on a visited link, and no other property.',
    );
    // Every element but a visited link takes any property.
    expect(ruleOf(Cond.not(Cond.visited))).toBe("&:where(:not(:visited)){opacity:0}");
  });

  // The rule of a marked link that was visited is one for a visited link too: the types refuse
  // it under another key (test/messages/errs.ts), and so does the style module when it runs.
  it.each([
    [
      "an element inside a visited one",
      Cond.within(row, Cond.visited),
      "~within(condTestRow:visited)",
    ],
    [
      "an element that holds a visited one",
      Cond.has(row, Cond.visited),
      "~has(condTestRow:visited)",
    ],
    [
      "a hovered element inside a visited one",
      Cond.and(Cond.hover, Cond.within(row, Cond.visited)),
      ":hover&~within(condTestRow:visited)",
    ],
  ])("refuses %s under a key no browser draws there", (_, cond, branch) => {
    expect(thrown(() => untyped(Look.make)({ opacity: { rest: 1, [cond]: 0 } }))).toBe(
      `InvalidValue Look.make: opacity: the branch ${JSON.stringify(branch)} is not taken. A browser draws color, backgroundColor, borderColor, outlineColor, columnRuleColor, caretColor, textDecorationColor, textEmphasisColor, fill and stroke on a visited link, and no other property.`,
    );
  });

  it("draws a color inside a visited element, and any key inside one that was not", () => {
    const inside = Look.make({
      color: { rest: "#00e", [Cond.within(row, Cond.visited)]: "#551a8b" },
    });

    expect(Sheet.css(inside)).toMatch(/:where\(\.M\w+:visited \*\)\{color:#551a8b\}/);
    expect(ruleOf(Cond.within(row, Cond.not(Cond.visited)))).toBe(
      "&:where(.MARK:not(:visited) *){opacity:0}",
    );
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
      'Unreachable Look.make: opacity never draws: the branch ":nth-child(odd)&:nth-child(even)" holds for no element: it has two places among the children that no child is at both of.',
      'Unreachable Look.make: opacity never draws: the branch ":focus-visible&!:focus" holds for no element: it has two states of which an element has one at most, or is at least one size and under a smaller one.',
      'Unreachable Look.make: opacity never draws: the branch "!:focus-within&:focus" holds for no element: it has two states of which an element has one at most, or is at least one size and under a smaller one.',
    ]);
    // The focus beside the hover is two conditions of which neither says more.
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.focus]: 0, [Cond.hover]: 0.5 } }))).toBe(
      'Ambiguous Look.make: opacity: ":focus" and ":hover" can both hold and neither says more. Nest one in the other, or make one exclude the other with Cond.not.',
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
    [
      "a mark's name that is no identifier",
      () => mark("my row"),
      'InvalidValue Cond.mark: "my row" is not taken. A mark is named in letters and digits, a lowercase letter first.',
    ],
    [
      "a property that is none",
      () => supports("colour", "red"),
      'InvalidValue Cond.supports(colour): "colour" is not taken. It takes a key a look sets.',
    ],
    [
      "a keyword the property does not take",
      () => supports("display", "griddy"),
      'InvalidValue Cond.supports(display): "griddy" is not taken. It takes "flow", "flow-root", "table", "flex", "grid", "ruby", "block", "block flow", "block flow-root", "block table", "block flex", "block grid", 56 more keywords.',
    ],
    [
      "one name for two values of a property",
      () => {
        supports("animationTimeline", Css.scroll(), { as: "condTestTwice" });
        supports("animationTimeline", Css.scroll("nearest", "inline"), { as: "condTestTwice" });
      },
      'InvalidValue Cond.supports(animationTimeline): "condTestTwice" is not taken. The name is taken by animation-timeline:scroll(): two values of one property are two names.',
    ],
    [
      "the negation of @starting-style",
      () => make({ opacity: { rest: 1, "!@starting-style": 0 } }),
      'InvalidValue a condition: "!@starting-style" is not taken. @starting-style has no negation: it is the value a transition starts from.',
    ],
    [
      "a width with a trailing dot",
      () => make({ opacity: { rest: 1, "@min-width:1.rem": 0 } }),
      'InvalidValue a condition: "@min-width:1.rem" is not taken. It is no condition of Cond: a condition is made by that module.',
    ],
    [
      "a mark read by an element inside it that has the focus ring",
      () => make({ opacity: { rest: 1, "~has(condTestRow:has(:focus-visible))": 0 } }),
      'InvalidValue a condition: "~has(condTestRow:has(:focus-visible))" is not taken. A mark is not read by it: a browser reads no :has() inside another.',
    ],
    [
      "a mark read in a query of the page",
      () => make({ opacity: { rest: 1, "~within(condTestRow@hover)": 0 } }),
      'InvalidValue a condition: "~within(condTestRow@hover)" is not taken. A mark is read in one literal of the marked element: a state of it.',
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

// Conjunctions no element is ever in, by the one table the types read too
// (`implied` and `opposed` of internal/cond.ts) and by arithmetic on places and sizes.
describe("two conditions that never hold at once", () => {
  const make = untyped(Look.make);

  const never = (a: string, b: string): string =>
    thrown(() => make({ opacity: { rest: 1, [`${a}&${b}`]: 0 } }));

  it.each([
    [Cond.first, Cond.even],
    [Cond.onlyChild, Cond.even],
    [Cond.nth(2, 1), Cond.even],
    [Cond.nth(2, 0), Cond.odd],
    [Cond.first, Cond.nth(0, 2)],
    [Cond.nth(4, 1), Cond.nth(6, 2)],
    [Cond.nth(-1, 3), Cond.nth(1, 4)],
    [Cond.nth(3, 0), Cond.nth(0, 4)],
    [Cond.last, Cond.nthLast(0, 2)],
    [Cond.firstOfType, Cond.nthOfType(2, 0)],
  ])("%s and %s are places no child is at both of", (a, b) => {
    expect(never(a, b)).toMatch(
      /holds for no element: it has two places among the children that no child is at both of\.$/,
    );
  });

  it.each([
    [Cond.print, Cond.screen],
    [Cond.outOfRange, Cond.valid],
    [Cond.outOfRange, Cond.userValid],
    [Cond.minHeight("600px"), Cond.not(Cond.minHeight("400px"))],
    [Cond.minHeight("600px"), Cond.not(Cond.minHeight("600px"))],
  ])("%s and %s are states of which one holds at most", (a, b) => {
    expect(never(a, b)).toMatch(/^Unreachable Look\.make: opacity never draws: /);
  });

  // The arithmetic is exact: places that meet somewhere are taken.
  it.each([
    [Cond.nth(2, 1), Cond.odd, "3"],
    [Cond.nth(4, 1), Cond.nth(6, 3), "9"],
    [Cond.nth(3, 0), Cond.even, "6"],
    [Cond.nth(-1, 3), Cond.nth(2, 1), "1"],
    [Cond.first, Cond.last, "an only child"],
    [Cond.nth(0, 2), Cond.nthLast(0, 2), "the second of three"],
    [Cond.minHeight("400px"), Cond.not(Cond.minHeight("600px")), "500px"],
    [Cond.minHeight("600px"), Cond.not(Cond.minWidth("400px")), "a tall, narrow page"],
  ])("%s and %s both hold (%s)", (a, b, where) => {
    expect(never(a, b), where).toBe("nothing");
  });

  it("refuses a place no child is at", () => {
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.nth(0, 0)]: 0 } }))).toMatch(
      /":nth-child\(0n\+0\)" names no place among the children\.$/,
    );
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.nth(-2, 0)]: 0 } }))).toMatch(
      /names no place among the children\.$/,
    );
  });

  // Branches of conditions that exclude each other are no two answers for one element.
  it.each([
    [Cond.first, Cond.even],
    [Cond.print, Cond.screen],
    [Cond.outOfRange, Cond.valid],
    [Cond.nth(0, 2), Cond.nth(0, 3)],
    [Cond.minHeight("600px"), Cond.not(Cond.minHeight("400px"))],
  ])("branches of %s and %s are not ambiguous", (a, b) => {
    expect(thrown(() => make({ opacity: { rest: 1, [a]: 0, [b]: 0.5 } }))).toBe("nothing");
  });

  it("still calls two conditions that can both hold ambiguous", () => {
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.first]: 0, [Cond.odd]: 0.5 } }))).toBe(
      "nothing",
    );
    expect(thrown(() => make({ opacity: { rest: 1, [Cond.last]: 0, [Cond.even]: 0.5 } }))).toMatch(
      /^Ambiguous /,
    );
    expect(
      thrown(() => make({ opacity: { rest: 1, [Cond.nth(3, 0)]: 0, [Cond.even]: 0.5 } })),
    ).toMatch(/^Ambiguous /);
  });

  it("keeps the table closed: what an entry implies, it lists", () => {
    const open = Object.entries<ReadonlyArray<string>>(implied).flatMap(([literal, list]) =>
      list.flatMap((one) =>
        (Object.hasOwn(implied, one) ? Object.entries<ReadonlyArray<string>>(implied) : [])
          .filter(([name]) => name === one)
          .flatMap(([, further]) => further.filter((far) => !list.includes(far)))
          .map((far) => `${literal} lacks ${far}`),
      ),
    );

    expect(open).toEqual([]);
  });
});
