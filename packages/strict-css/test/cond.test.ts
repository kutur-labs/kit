// What each condition is in the stylesheet. A condition is its text, so a look with one branch
// is drawn and the rule's selector and the rules around it are read back.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import { implied } from "../src/internal/cond.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { said, thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const row = Cond.mark("condTestRow", Part.facts({ states: { open: true } }));

const slot = Cond.mark("condTestSlot");

const tone = Token.vars("condTestTone", { ink: "#000000", gap: "1rem", weight: 400 });

// The rule a branch is written as, with the class left out: `&` stands for it.
const ruleOf = (cond: string): string => {
  // One branch under a condition made by `Cond`, whose literal type this helper widens. The
  // cursor is a key a look may branch by the pointer too.
  const look: Look.Any = untyped(Look.make)({ cursor: { rest: "auto", [cond]: "pointer" } });
  const name = classOf(look);
  const css = Sheet.css(look);

  return css
    .slice(css.indexOf("{cursor:auto}") + "{cursor:auto}".length, -1)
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
    [Cond.hover, "&:where(:hover){cursor:pointer}"],
    [Cond.not(Cond.disabled), "&:where(:not(:disabled)){cursor:pointer}"],
    [Cond.hidden, "&:where([hidden]){cursor:pointer}"],
    [Cond.aria("selected", "true"), '&:where([aria-selected="true"]){cursor:pointer}'],
    [Cond.and(Cond.hover, Cond.hoverable), "@media (hover:hover){&:where(:hover){cursor:pointer}}"],
    [Cond.reducedMotion, "@media (prefers-reduced-motion:reduce){&{cursor:pointer}}"],
    [Cond.not(Cond.reducedMotion), "@media not (prefers-reduced-motion:reduce){&{cursor:pointer}}"],
    [Cond.dark, "@media (prefers-color-scheme:dark){&{cursor:pointer}}"],
    [Cond.print, "@media print{&{cursor:pointer}}"],
    [Cond.not(Cond.print), "@media not print{&{cursor:pointer}}"],
    [Cond.focus, "&:where(:focus){cursor:pointer}"],
    // Round 2: the states of a media element. Those of a caption read aloud are a cue's.
    [Cond.paused, "&:where(:paused){cursor:pointer}"],
    [Cond.seeking, "&:where(:seeking){cursor:pointer}"],
    [Cond.buffering, "&:where(:buffering){cursor:pointer}"],
    [Cond.stalled, "&:where(:stalled){cursor:pointer}"],
    [Cond.muted, "&:where(:muted){cursor:pointer}"],
    [Cond.volumeLocked, "&:where(:volume-locked){cursor:pointer}"],
    [Cond.pictureInPicture, "&:where(:picture-in-picture){cursor:pointer}"],
    // Round 3: a link not visited, which every engine reads.
    [Cond.unvisited, "&:where(:link){cursor:pointer}"],
    [Cond.invalid, "&:where(:invalid){cursor:pointer}"],
    [Cond.odd, "&:where(:nth-child(odd)){cursor:pointer}"],
    [Cond.ltr, "&:where(:dir(ltr)){cursor:pointer}"],
    [Cond.lang("zh-Hant"), "&:where(:lang(zh-Hant)){cursor:pointer}"],
    [Cond.even, "&:where(:nth-child(even)){cursor:pointer}"],
    [Cond.minWidth("37.5rem"), "@media (width>=37.5rem){&{cursor:pointer}}"],
    [Cond.not(Cond.minWidth("600px")), "@media not (width>=600px){&{cursor:pointer}}"],
    [Cond.minResolution("2dppx"), "@media (resolution>=2dppx){&{cursor:pointer}}"],
    [Cond.starting, "@starting-style{&{cursor:pointer}}"],
    [
      Cond.supports("cornerShape", "squircle"),
      "@supports (corner-shape:squircle){&{cursor:pointer}}",
    ],
    [
      Cond.supports("animationTimeline", Css.scroll(), { as: "scroll" }),
      "@supports (animation-timeline:scroll()){&{cursor:pointer}}",
    ],
    [
      Cond.and(Cond.forcedColors, Cond.minWidth("40rem")),
      "@media (forced-colors:active){@media (width>=40rem){&{cursor:pointer}}}",
    ],
    [
      Cond.and(Cond.hover, Cond.hoverable, Cond.not(Cond.disabled), Cond.not(Cond.checked)),
      "@media (hover:hover){&:where(:not(:checked):not(:disabled):hover){cursor:pointer}}",
    ],
    [Cond.focusVisibleWithin, "&:where(:has(:focus-visible)){cursor:pointer}"],
    [Cond.not(Cond.focusVisibleWithin), "&:where(:not(:has(:focus-visible))){cursor:pointer}"],
    [Cond.within(row), "&:where(.MARK *){cursor:pointer}"],
    [Cond.within(row, Cond.hover), "&:where(.MARK:hover *){cursor:pointer}"],
    [Cond.within(row, "[data-open]"), "&:where(.MARK[data-open] *){cursor:pointer}"],
    [
      Cond.beside(row, Cond.checked),
      "&:where(.MARK:checked~*,:has(~.MARK:checked)){cursor:pointer}",
    ],
    [Cond.has(row, Cond.not(Cond.empty)), "&:where(:has(.MARK:not(:empty))){cursor:pointer}"],
    [Cond.not(Cond.within(row)), "&:where(:not(.MARK *)){cursor:pointer}"],
    [Cond.minInlineSize(row, "30rem"), "@container MARK (inline-size>=30rem){&{cursor:pointer}}"],
  ])("%s is %s", (cond, rule) => {
    expect(ruleOf(cond)).toBe(rule);
  });

  // A browser draws a few colors on a visited link and hides every other property of the rule,
  // so that no page learns where its reader has been: a branch for one under another key is a
  // rule no browser applies.
  it("draws :visited for the keys a browser draws there, and refuses it under any other", () => {
    const make = untyped(Look.make);

    const visited = Look.make({ color: { rest: "#00e", [Cond.visited]: "#551a8b" } });

    expect(Sheet.css(visited)).toMatch(/\.co\w+:where\(:visited\)\{color:#551a8b\}/);

    // S14: a fill, an edge or a ring under :visited is drawn over what the check did not read.
    for (const key of ["backgroundColor", "borderColor", "columnRuleColor", "caretColor"]) {
      expect(thrown(() => make({ [key]: { rest: "#00e", [Cond.visited]: "#551a8b" } }))).toMatch(
        /not taken\. (?:A browser draws only an opaque color on a visited link: a look writes color alone under Cond\.visited|It is written by a Surface)/,
      );
    }

    expect(thrown(() => make({ opacity: { rest: 1, [Cond.visited]: 0 } }))).toBe(
      'InvalidValue Look.make: opacity: the branch ":visited" is not taken. A browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited.',
    );
    expect(
      thrown(() =>
        make({ display: { rest: "block", [Cond.and(Cond.hover, Cond.visited)]: "none" } }),
      ),
    ).toBe(
      'InvalidValue Look.make: display: the branch ":hover&:visited" is not taken. A browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited.',
    );
    // Every element but a visited link takes any property.
    expect(ruleOf(Cond.not(Cond.visited))).toBe("&:where(:not(:visited)){cursor:pointer}");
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
      `InvalidValue Look.make: opacity: the branch ${JSON.stringify(branch)} is not taken. A browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited.`,
    );
  });

  it("draws a color inside a visited element, and any key inside one that was not", () => {
    const inside = Look.make({
      color: { rest: "#00e", [Cond.within(row, Cond.visited)]: "#551a8b" },
    });

    expect(Sheet.css(inside)).toMatch(/:where\(\.M\w+:visited \*\)\{color:#551a8b\}/);
    expect(ruleOf(Cond.within(row, Cond.not(Cond.visited)))).toBe(
      "&:where(.MARK:not(:visited) *){cursor:pointer}",
    );
  });

  // A ring says more than the focus, and the focus more than the focus within: each rule comes
  // after the one it says more than, whatever order the keys were written in.
  it("orders the focus conditions by what each implies", () => {
    const look = Look.make({
      columnRuleStyle: {
        [Cond.focusVisible]: "solid",
        rest: "none",
        [Cond.focus]: "dashed",
        [Cond.focusWithin]: "dotted",
      },
    });

    expect(Sheet.css(look).replaceAll(`.${classOf(look)}`, "&")).toContain(
      "&{column-rule-style:none}&:where(:focus-within){column-rule-style:dotted}&:where(:focus){column-rule-style:dashed}&:where(:focus-visible){column-rule-style:solid}",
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
    expect(ruleOfOn(facts.states.side.top)).toBe('&:where([data-side="top"]){cursor:pointer}');
  });
});

// A state needs a part: the branch is drawn through an override of a contract with the state.
const ruleOfOn = (cond: string): string => {
  const part = Part.make("part", Part.facts({ states: { open: true, side: ["top"] } }), {});

  const override = String(
    untyped(Part.override)(
      part,
      untyped(Look.make)({ cursor: { rest: "auto", [cond]: "pointer" } }),
    ),
  );

  const css: string = untyped(Sheet.css)(override);

  return css
    .slice(css.indexOf("{cursor:auto}") + "{cursor:auto}".length, -1)
    .replaceAll(`.${override}`, "&");
};

describe("Cond refuses, when a style module runs", () => {
  const mark = untyped(Cond.mark);
  const supports = untyped(Cond.supports);
  const make = untyped(Look.make);

  it.each([
    [
      "a mark's name that is no identifier",
      () => mark("my row"),
      'InvalidValue Cond.mark: "my row" is not taken. A mark is named in at most 256 letters and digits, a lowercase letter first.',
    ],
    [
      "a property that is none",
      () => supports("colour", "red"),
      'InvalidValue Cond.supports(colour): "colour" is not taken. It takes a key a look sets.',
    ],
    [
      "a keyword the property does not take",
      () => supports("display", "griddy"),
      'InvalidValue Cond.supports(display): "griddy" is not taken. It takes "flow", "flow-root", "table", "flex", "grid", "ruby", "block", "block flow", "block flow-root", "block table", "block flex", "block grid", 57 more keywords.',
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
    // Round 2: each was refused by the types of `Cond.and` and emitted by the run.
    [
      "an aria state at a value it does not take",
      "[aria-selected=bogus]",
      "An aria state is read by Cond.aria, at a value its name takes.",
    ],
    [
      "an aria attribute that is no state of Cond.aria",
      "[aria-bogus=true]",
      "An aria state is read by Cond.aria, at a value its name takes.",
    ],
    [
      "a value another state takes",
      "![aria-expanded=mixed]",
      "An aria state is read by Cond.aria, at a value its name takes.",
    ],
    [
      "an aria state with no value",
      "[aria-busy]",
      "An aria state is read by Cond.aria, at a value its name takes.",
    ],
    [
      "a literal negated twice",
      "!!:hover",
      "A literal is negated once: Cond.not(Cond.not(c)) is c.",
    ],
  ])("a condition typed by hand: %s", (_, cond, takes) => {
    expect(said(() => make({ opacity: { rest: 1, [cond]: 0 } }))).toBe(
      `a condition: ${JSON.stringify(cond)} is not taken. ${takes}`,
    );
  });

  it("reads an aria state inside a mark as it reads one of the element", () => {
    expect(
      said(() => make({ opacity: { rest: 1, "~within(condTestSlot[aria-selected=no])": 0 } })),
    ).toBe(
      'a condition: "~within(condTestSlot[aria-selected=no])" is not taken. An aria state is read by Cond.aria, at a value its name takes.',
    );
    expect(Cond.not(Cond.not(Cond.hover))).toBe(":hover");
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

// The queries of the page, of a container and of the browser, and a scope: what each is in the
// stylesheet, what each says more than, and what never holds.
describe("a query and a scope", () => {
  const make = untyped(Look.make);

  it.each([
    [Cond.grid, "@media (grid){&{cursor:pointer}}"],
    [Cond.minAspectRatio(16, 9), "@media (aspect-ratio>=16/9){&{cursor:pointer}}"],
    [Cond.not(Cond.minAspectRatio(4, 3)), "@media not (aspect-ratio>=4/3){&{cursor:pointer}}"],
    [Cond.minColor(8), "@media (color>=8){&{cursor:pointer}}"],
    [Cond.minColorIndex(256), "@media (color-index>=256){&{cursor:pointer}}"],
    [Cond.minMonochrome(1), "@media (monochrome>=1){&{cursor:pointer}}"],
    [Cond.overflowBlock("paged"), "@media (overflow-block:paged){&{cursor:pointer}}"],
    [Cond.overflowInline("none"), "@media (overflow-inline:none){&{cursor:pointer}}"],
    [Cond.scan("interlace"), "@media (scan:interlace){&{cursor:pointer}}"],
    [Cond.update("slow"), "@media (update:slow){&{cursor:pointer}}"],
    [Cond.videoDynamicRange("high"), "@media (video-dynamic-range:high){&{cursor:pointer}}"],
    [
      Cond.viewportSegments("horizontal", 2),
      "@media (horizontal-viewport-segments:2){&{cursor:pointer}}",
    ],
    [
      Cond.supportsSelector(Cond.targetCurrent),
      "@supports selector(:target-current){&{cursor:pointer}}",
    ],
    [
      Cond.not(Cond.supportsSelector(Cond.nth(2, -1))),
      "@supports not selector(:nth-child(2n-1)){&{cursor:pointer}}",
    ],
    [Cond.supportsFontTech("color-COLRv1"), "@supports font-tech(color-COLRv1){&{cursor:pointer}}"],
    [Cond.supportsFontFormat("woff2"), "@supports font-format(woff2){&{cursor:pointer}}"],
    [Cond.minBlockSize(row, "10rem"), "@container MARK (block-size>=10rem){&{cursor:pointer}}"],
    [
      Cond.minContainerAspectRatio(row, 2, 1),
      "@container MARK (aspect-ratio>=2/1){&{cursor:pointer}}",
    ],
    [Cond.containerPortrait(row), "@container MARK (orientation:portrait){&{cursor:pointer}}"],
    [
      Cond.not(Cond.containerPortrait(row)),
      "@container MARK not (orientation:portrait){&{cursor:pointer}}",
    ],
    [Cond.stuck(row), "@container MARK scroll-state(stuck){&{cursor:pointer}}"],
    [
      Cond.stuck(row, "block-start"),
      "@container MARK scroll-state(stuck:block-start){&{cursor:pointer}}",
    ],
    [
      Cond.snapped(row, "inline"),
      "@container MARK scroll-state(snapped:inline){&{cursor:pointer}}",
    ],
    [
      Cond.not(Cond.scrollable(row, "block-end")),
      "@container MARK not scroll-state(scrollable:block-end){&{cursor:pointer}}",
    ],
    [Cond.scrolled(row), "@container MARK scroll-state(scrolled){&{cursor:pointer}}"],
    [Cond.scope(row, slot), "@scope (.MARK) to (.MARK){&{cursor:pointer}}"],
  ])("%s is %s", (cond, rule) => {
    expect(ruleOf(cond)).toBe(rule);
  });

  it("names a container only where a container query reads the mark", () => {
    const scoped = Look.make({ opacity: { rest: 1, [Cond.scope(row, slot)]: 0 } });
    const sized = Look.make({ opacity: { rest: 1, [Cond.minBlockSize(row, "10rem")]: 0 } });

    expect(Sheet.css(scoped)).not.toMatch(/container-name/);
    expect(Sheet.css(sized)).toMatch(/\.(M[a-z]{5}0)\{container-name:\1\}/);
  });

  // What says more is written after what it says more than, whatever the order of the keys.
  it("orders a larger least count, density and gamut after a smaller one", () => {
    const css = Sheet.css(
      Look.make({
        opacity: { [Cond.minColor(8)]: 0.2, rest: 1, [Cond.minColor(4)]: 0.6 },
        order: { [Cond.minResolution("2dppx")]: 2, rest: 0, [Cond.minResolution("1.5dppx")]: 1 },
        zIndex: { [Cond.rec2020Gamut]: 2, rest: 0, [Cond.srgbGamut]: 1 },
      }),
    );

    expect(css.indexOf("(color>=4)")).toBeLessThan(css.indexOf("(color>=8)"));
    expect(css.indexOf("(resolution>=1.5dppx)")).toBeLessThan(css.indexOf("(resolution>=2dppx)"));
    expect(css.indexOf("(color-gamut:srgb)")).toBeLessThan(css.indexOf("(color-gamut:rec2020)"));
  });

  it("orders a state at an edge after the state along its axis, and that after the state", () => {
    const look = Look.make({
      opacity: {
        [Cond.scrollable(row, "block-start")]: 0.2,
        rest: 1,
        [Cond.scrollable(row)]: 0.6,
        [Cond.scrollable(row, "block")]: 0.4,
      },
    });

    const css = Sheet.css(look).replaceAll(/M[a-z]{5}0/g, "MARK");

    expect(css.indexOf("scroll-state(scrollable)")).toBeLessThan(
      css.indexOf("scroll-state(scrollable:block)"),
    );
    expect(css.indexOf("scroll-state(scrollable:block)")).toBeLessThan(
      css.indexOf("scroll-state(scrollable:block-start)"),
    );
  });

  it("orders a scope after the mark it is inside", () => {
    const look = Look.make({
      opacity: { [Cond.scope(row, slot)]: 0.5, rest: 1, [Cond.within(row)]: 0 },
    });

    const css = Sheet.css(look);

    expect(css.indexOf(":where(.M")).toBeLessThan(css.indexOf("@scope"));
  });

  it.each([
    [Cond.overflowBlock("paged"), Cond.overflowBlock("scroll")],
    [Cond.scan("interlace"), Cond.scan("progressive")],
    [Cond.viewportSegments("vertical", 1), Cond.viewportSegments("vertical", 2)],
    [Cond.minAspectRatio(16, 9), Cond.not(Cond.minAspectRatio(4, 3))],
    [Cond.minContainerAspectRatio(row, 8, 6), Cond.not(Cond.minContainerAspectRatio(row, 4, 3))],
    [Cond.minBlockSize(row, "20rem"), Cond.not(Cond.minBlockSize(row, "10rem"))],
    [Cond.stuck(row, "block-end"), Cond.not(Cond.stuck(row))],
    [Cond.scope(row, slot), Cond.not(Cond.within(row))],
    [Cond.minColor(8), Cond.not(Cond.minColor(4))],
    [Cond.minColorIndex(256), Cond.not(Cond.minColorIndex(16))],
    [Cond.minMonochrome(2), Cond.not(Cond.minMonochrome(1))],
    [Cond.minResolution("2dppx"), Cond.not(Cond.minResolution("1dppx"))],
    [Cond.rec2020Gamut, Cond.not(Cond.wideGamut)],
    [Cond.displayMode("fullscreen"), Cond.displayMode("browser")],
    [Cond.scripted, Cond.scriptedOnLoad],
  ])("%s and %s never hold at once", (a, b) => {
    expect(thrown(() => make({ opacity: { rest: 1, [`${a}&${b}`]: 0 } }))).toMatch(
      /^Unreachable Look\.make: opacity never draws: /,
    );
    expect(thrown(() => make({ opacity: { rest: 1, [a]: 0, [b]: 0.5 } }))).toBe("nothing");
  });

  it.each([
    [Cond.minColor(8), Cond.minColorIndex(10)],
    [Cond.anyFine, Cond.anyCoarse],
    [Cond.stuck(row, "block-start"), Cond.stuck(row, "block-end")],
    [Cond.snapped(row, "block"), Cond.snapped(row, "inline")],
    [Cond.scope(row, slot), Cond.hover],
  ])("%s and %s can both hold and neither says more", (a, b) => {
    expect(thrown(() => make({ opacity: { rest: 1, [a]: 0, [b]: 0.5 } }))).toMatch(/^Ambiguous /);
  });

  it.each([
    ["a count of no bits", () => untyped(Cond.minColor)(0), "Cond.minColor", "0"],
    [
      "a count that is no whole number",
      () => untyped(Cond.minMonochrome)(1.5),
      "Cond.minMonochrome",
      "1.5",
    ],
    [
      "a fold of no segments",
      () => untyped(Cond.viewportSegments)("vertical", 0),
      "Cond.viewportSegments",
      "0",
    ],
  ])("refuses %s", (_, run, where, value) => {
    expect(thrown(run)).toBe(
      `InvalidValue ${where}: ${value} is not taken. A count, of bits, colors or segments or of a ratio's two sides, is a whole number above 0.`,
    );
  });

  it.each([
    ["@min-aspect-ratio:16:0", "It is no condition of Cond: a condition is made by that module."],
    ["@min-width:0rem", "A size is above 0."],
    ["~min-block-size(condTestRow):0px", "A size is above 0."],
    ["~scope(condTestRow to condTestRow)", "A scope's limit is another mark than its root."],
    ["@overflow-block=hidden", "overflow-block is one of none, scroll, paged."],
    [
      "@font-tech:incremental",
      "A font's tech is one of features-opentype, features-aat, features-graphite, color-COLRv0, color-COLRv1, color-SVG, color-sbix, color-CBDT, variations, palettes.",
    ],
    [
      "@font-format:embedded-opentype",
      "A font's format is one of collection, opentype, truetype, woff, woff2, svg.",
    ],
    [
      "@selector(~within(condTestRow))",
      "Cond.supportsSelector takes a pseudo-class of the element Cond makes, with no mark.",
    ],
    [
      "@selector(:nth-child(2n+1 of ~condTestRow))",
      "Cond.supportsSelector takes a pseudo-class of the element Cond makes, with no mark.",
    ],
    [
      "~stuck(condTestRow):top",
      "stuck is one of block-start, block-end, inline-start, inline-end, or none of them.",
    ],
    ["~snapped(condTestRow):both", "snapped is one of block, inline, or none of them."],
    [
      "!~scope(condTestRow to condTestSlot)",
      "A scope has no negation: Cond.not(Cond.within(limit)) is outside one.",
    ],
    [
      "~scope(condTestRow to condTestNobody)",
      'No mark is named "condTestNobody": a condition that reads a mark is made from the mark, by Cond.within, Cond.beside, Cond.has or Cond.minInlineSize.',
    ],
  ])("refuses %s typed by hand", (cond, takes) => {
    expect(said(() => make({ opacity: { rest: 1, [cond]: 0 } }))).toBe(
      `a condition: ${JSON.stringify(cond)} is not taken. ${takes}`,
    );
  });

  it("refuses a scope with no limit, which the types refuse, with the condition to write", () => {
    const scope = untyped(Cond.scope);

    expect(thrown(() => scope(row))).toBe(
      "InvalidValue Cond.scope: undefined is not taken. It takes a mark as the scope's limit: a scope with no limit is Cond.within(root).",
    );
    expect(thrown(() => scope(row, "condTestSlot"))).toBe(
      'InvalidValue Cond.scope: "condTestSlot" is not taken. It takes a mark as the scope\'s limit: a scope with no limit is Cond.within(root).',
    );
  });

  it("refuses a branch in two scopes", () => {
    const other = Cond.mark("condTestOther");

    expect(
      thrown(() =>
        make({ opacity: { rest: 1, [`${Cond.scope(row, slot)}&${Cond.scope(other, slot)}`]: 0 } }),
      ),
    ).toMatch(
      /it is in two scopes: a branch is in one, and Cond\.within reads another mark around it\.$/,
    );
  });
});

describe("a token of a container", () => {
  const make = untyped(Look.make);

  it("is a style query of the marked element, under the token's name", () => {
    const look = Look.make({
      opacity: { rest: 1, [Cond.token(row, tone.ink, "#0068d6")]: 0 },
    });

    expect(Sheet.css(look)).toMatch(
      /\.(M[a-z]{5}0)\{container-name:\1\}.*@container \1 style\((--x\w+):#0068d6\)\{\.\w+\{opacity:0\}\}/,
    );
    expect(ruleOf(Cond.not(Cond.token(row, tone.gap, "2rem")))).toMatch(
      /^@container MARK not style\(--x\w+:2rem\)\{&\{cursor:pointer\}\}$/,
    );
    expect(ruleOf(Cond.token(row, tone.weight, 700))).toMatch(/style\(--x\w+:700\)/);
  });

  it("takes two values of one token as two branches that never hold at once", () => {
    const a = Cond.token(row, tone.ink, "#000000");
    const b = Cond.token(row, tone.ink, "#ffffff");

    expect(thrown(() => make({ opacity: { rest: 1, [a]: 0, [b]: 0.5 } }))).toBe("nothing");
    expect(thrown(() => make({ opacity: { rest: 1, [`${a}&${b}`]: 0 } }))).toMatch(/^Unreachable /);
    expect(
      thrown(() =>
        make({ opacity: { rest: 1, [a]: 0, [Cond.token(row, tone.gap, "1rem")]: 0.5 } }),
      ),
    ).toMatch(/^Ambiguous /);
  });

  it.each([
    ["a value of another kind", () => untyped(Cond.token)(row, tone.ink, "1rem")],
    ["a value written as no text", () => untyped(Cond.token)(row, tone.ink, Css.rgb(0, 0, 0))],
    ["a value no token is", () => untyped(Cond.token)(row, "#000000", "#000000")],
  ])("refuses %s", (_, run) => {
    expect(thrown(run)).toMatch(/^InvalidValue Cond\.token: /);
  });

  it("refuses a name CSS writes escaped with the sentence of the types", () => {
    const mode = Token.vars("condTestMode", { mode: Css.ident("calm") });
    const token = untyped(Cond.token);

    expect(thrown(() => token(row, mode.mode, Css.ident("loud")))).toBe("nothing");
    expect(thrown(() => token(row, mode.mode, Css.ident("1x")))).toBe(
      'InvalidValue Cond.token: Css.ident("1x") is not taken. A name in a query is written as it is, in letters, digits, _ and -: a digit, or a dash and a digit, first would start it as a number.',
    );
  });
});

// The selectors an engine reads that a stage wrote from the engine step: each is its own
// pseudo-class, and a heading is held to its levels.
describe("a heading, an interest, a navigation, a caption read now and an overlay", () => {
  it.each([
    [Cond.heading, "&:where(:heading){cursor:pointer}"],
    [Cond.headingLevel(2), "&:where(:heading(2)){cursor:pointer}"],
    [Cond.headingLevel(1, 3, 6), "&:where(:heading(1,3,6)){cursor:pointer}"],
    [Cond.not(Cond.headingLevel(1)), "&:where(:not(:heading(1))){cursor:pointer}"],
    [Cond.interestSource, "&:where(:interest-source){cursor:pointer}"],
    [Cond.interestTarget, "&:where(:interest-target){cursor:pointer}"],
    [Cond.navigationSource, "&:where(:navigation-source){cursor:pointer}"],
    [Cond.xrOverlay, "&:where(:xr-overlay){cursor:pointer}"],
  ])("%s is %s", (cond, rule) => {
    expect(ruleOf(cond)).toBe(rule);
  });

  it.each([
    ["out of order", [2, 1]],
    ["given twice", [1, 1]],
    ["below 1", [0]],
    ["above 6", [7]],
    ["with a fraction", [1.5]],
    ["none", []],
  ])("refuses levels %s, as the types do", (_, levels) => {
    expect(thrown(() => untyped(Cond.headingLevel)(...levels))).toMatch(
      /^InvalidValue Cond\.headingLevel: .* is not taken\. It takes levels of a heading from 1 to 6, each once and in order\.$/,
    );
  });

  it.each([":heading(2,1)", ":heading(1,1)", ":heading(7)", ":heading()", ":heading(1, 2)"])(
    "refuses %s typed by hand",
    (literal) => {
      expect(said(() => ruleOf(literal))).toMatch(/is not taken\./);
    },
  );

  it.each([
    ["two levels", Cond.headingLevel(1), Cond.headingLevel(2)],
    ["levels with none in common", Cond.headingLevel(1, 2), Cond.headingLevel(3, 4)],
    ["no heading and a level", Cond.not(Cond.heading), Cond.headingLevel(3)],
    ["outside levels and one of them", Cond.not(Cond.headingLevel(1, 2)), Cond.headingLevel(1)],
  ])("never holds %s at once", (_, a, b) => {
    expect(said(() => ruleOf(untyped(Cond.and)(a, b)))).toMatch(
      /no heading is at every level it names/,
    );
  });

  it("holds a level outside others beside them, and orders a level after the levels it is among", () => {
    expect(ruleOf(Cond.and(Cond.not(Cond.headingLevel(1)), Cond.headingLevel(1, 2)))).toMatch(
      /^&:where\(.*:heading\(1,2\).*\)\{cursor:pointer\}$/,
    );

    const css = Sheet.css(
      Look.make({
        opacity: {
          rest: 1,
          [Cond.heading]: 0.1,
          [Cond.headingLevel(1, 2)]: 0.2,
          [Cond.headingLevel(1)]: 0.3,
          [Cond.headingLevel(3)]: 0.4,
        },
      }),
    );

    const at = (text: string): number => css.indexOf(text);

    expect(at(":where(:heading){opacity:.1}")).toBeGreaterThan(-1);
    expect(at(":where(:heading){opacity:.1}")).toBeLessThan(at(":where(:heading(1,2))"));
    expect(at(":where(:heading(1,2)){opacity:.2}")).toBeLessThan(at(":where(:heading(1))"));
    expect(at(":where(:heading(3)){opacity:.4}")).toBeGreaterThan(at(":where(:heading)"));
  });

  it("refuses two levels that can both hold where neither says more", () => {
    expect(
      thrown(() =>
        untyped(Look.make)({
          opacity: { rest: 1, [Cond.headingLevel(1, 2)]: 0, [Cond.headingLevel(2, 3)]: 0.5 },
        }),
      ),
    ).toMatch(/^Ambiguous /);
  });

  it("holds the caption read now apart from those before and after it", () => {
    expect(said(() => ruleOf(untyped(Cond.and)(Cond.current, Cond.future)))).toMatch(
      /holds for no element/,
    );
    expect(said(() => ruleOf(untyped(Cond.and)(Cond.past, Cond.current)))).toMatch(
      /holds for no element/,
    );
    expect(
      thrown(() =>
        Look.make({
          "::cue": {
            opacity: { rest: 1, [Cond.past]: 0.2, [Cond.current]: 1, [Cond.future]: 0.6 },
          },
        }),
      ),
    ).toBe("nothing");
  });

  it("writes a state of a cue in the argument of ::cue", () => {
    const css = Sheet.css(
      Look.make({ "::cue": { opacity: { rest: 1, [Cond.past]: 0.2, [Cond.future]: 0.5 } } }),
    );

    expect(css).toMatch(/::cue\(:past\)\{opacity:\.2\}/);
    expect(css).toMatch(/::cue\(:future\)\{opacity:\.5\}/);
  });

  it("refuses a state of a cue outside ::cue, where no element is in one", () => {
    const said_ =
      'InvalidValue a condition: ":past" is not taken. Cond.past, Cond.future and Cond.current are states of a caption\'s cue: a branch under "::cue" asks them, and no element outside it is in one.';

    expect(thrown(() => untyped(Look.make)({ opacity: { rest: 1, [Cond.past]: 0.5 } }))).toBe(
      said_,
    );
    expect(
      thrown(() => untyped(Look.make)({ "::before": { opacity: { rest: 1, [Cond.past]: 0.5 } } })),
    ).toBe(said_);
    expect(
      thrown(() => untyped(Look.make)({ opacity: { rest: 1, [Cond.not(Cond.future)]: 0.5 } })),
    ).toMatch(/^InvalidValue a condition: "!:future" is not taken\. Cond\.past, /);
  });
});
