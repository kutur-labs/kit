// What the run refuses of the text a constructor is given in each of its slots, and of the values
// a slot holds beyond its kind, as test/types/slots.ts holds the types to; and the build's
// baseline holding a value by the kind it is and by the key it is set on.
import { afterEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as CustomFunction from "../src/CustomFunction.ts";
import { holdTo } from "../src/internal/baseline.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import * as TypeScale from "../src/TypeScale.ts";
import { fresh } from "./fresh.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

const make = untyped(Look.make);

const css = (fields: Parameters<typeof make>[0]): string => Sheet.css(make(fields));

afterEach(() => {
  holdTo(0);
  fresh();
});

describe("a constructor's text, spelt as a key spells it", () => {
  it.each([
    ["env()", () => untyped(Css.env)("safe-area-inset-top", "1e3px"), "Css.env", "1e3px"],
    ["minmax()", () => untyped(Css.minmax)("01px", "1fr"), "Css.minmax", "01px"],
    ["an anchor's side", () => untyped(Css.anchor)("1e1%"), "Css.anchor", "1e1%"],
    ["a position", () => untyped(Css.position)(["left", "+1px"], "top"), "Css.position", "+1px"],
    ["a step", () => untyped(Css.transform)({ rotate: "1e2deg" }), "Css.transform", "1e2deg"],
    ["an easing", () => untyped(Css.linear)(0, [0.5, "1.50%"], 1), "Css.linear", "1.50%"],
  ])("%s", (_, run, where, text) => {
    expect(thrown(run)).toMatch(
      new RegExp(`^InvalidValue ${where}: "${text.replace("+", "\\+")}" is not taken\\.`),
    );
  });

  it("a value of a list where a key reads it", () => {
    // An animation's options are read as the keys they write.
    const fade = Motion.keyframes({ from: { opacity: 0 } });

    expect(
      thrown(() =>
        Motion.animations(
          untyped(Motion.animate)(fade, { duration: untyped(Css.list)("1e3s", "1s") }),
        ),
      ),
    ).toBe('InvalidValue Motion.animate: duration: "1e3s" is not taken. It takes a time, "auto".');
  });
});

describe("a length that is no percentage, where a function's grammar has none", () => {
  it.each([
    ["a box's shadow", () => untyped(Css.shadow)({ x: "5%", color: "#000000" }), "Css.shadow"],
    [
      "a text's shadow",
      () => untyped(Css.textShadow)({ y: "5%", color: "#000000" }),
      "Css.textShadow",
    ],
    ["a blur", () => untyped(Css.filter)({ blur: "5%" }), "Css.filter"],
    [
      "a drop shadow",
      () => untyped(Css.filter)({ dropShadow: { x: "5%", color: "#000000" } }),
      "Css.filter",
    ],
    ["translateZ()", () => untyped(Css.transform)({ translateZ: "5%" }), "Css.transform"],
    [
      "translate3d()",
      () => untyped(Css.transform)({ translate3d: ["5%", "5%", "5%"] }),
      "Css.transform",
    ],
  ])("%s refuses one written as text", (_, run, where) => {
    expect(thrown(run)).toMatch(
      new RegExp(
        `^InvalidValue ${where}: "5%" is not taken\\. It takes a length that is no percentage`,
      ),
    );
  });

  it("refuses a calculation of one, and takes one of lengths", () => {
    expect(thrown(() => untyped(Css.transform)({ perspective: Css.max("1%", "2px") }))).toBe(
      "InvalidValue Css.transform: a length that may be a percentage is not taken. It takes a length that is no percentage.",
    );
    expect(
      css({ boxShadow: Css.shadow({ x: Css.max("1px", "2px"), color: "#000000" }) }),
    ).toContain("{box-shadow:max(1px,2px) 0 0 0 #000}");
    expect(css({ transform: Css.transform({ translate3d: ["5%", "5%", "5px"] }) })).toContain(
      "{transform:translate3d(5%,5%,5px)}",
    );
  });
});

describe("a size that is not below 0", () => {
  it("refuses a width or a height of xywh() below 0, and takes a corner there", () => {
    expect(thrown(() => untyped(Css.xywh)("1px", "1px", "-1px", "1px"))).toBe(
      'InvalidValue Css.xywh: "-1px" is not taken. It takes 0 or more.',
    );
    expect(thrown(() => untyped(Css.xywh)("1px", "1px", "1px", "-5%"))).toBe(
      'InvalidValue Css.xywh: "-5%" is not taken. It takes 0 or more.',
    );
    expect(css({ clipPath: Css.xywh("-1px", "-1px", "1px", "1px") })).toContain(
      "{clip-path:xywh(-1px -1px 1px 1px)}",
    );
  });
});

describe("a track of fit-content()", () => {
  it("is taken by the keys of tracks, and by no length", () => {
    expect(css({ gridAutoRows: Css.fitContent("20rem") })).toContain(
      "{grid-auto-rows:fit-content(20rem)}",
    );
    expect(css({ gridTemplateColumns: Css.tracks([Css.fitContent("5px"), "1fr"]) })).toContain(
      "{grid-template-columns:fit-content(5px) 1fr}",
    );
    expect(thrown(() => make({ inlineSize: Css.fitContent("5px") }))).toMatch(
      /^InvalidValue inlineSize: a tracks is not taken\./,
    );
  });
});

describe("a token whose default is a percentage", () => {
  it("is refused where a key's lengths are none, directly and through a calculation or a call", () => {
    const share = Token.vars("slotRunShare", { part: "5%", edge: "5px" });
    const lengthOf = CustomFunction.make({ l: "length" }, "length", (p) => p.l);

    const refused =
      "InvalidValue borderBlockStartWidth: a length that may be a percentage is not taken. It takes a length that is no percentage.";

    expect(thrown(() => make({ borderBlockStartWidth: share.part }))).toBe(refused);
    expect(thrown(() => make({ borderBlockStartWidth: Css.plus(share.part, "1px") }))).toBe(
      refused,
    );
    expect(
      thrown(() =>
        make({ borderBlockStartWidth: CustomFunction.call(lengthOf, { l: share.part }) }),
      ),
    ).toBe(refused);
    expect(thrown(() => make({ inlineSize: share.part, borderBlockStartWidth: share.edge }))).toBe(
      "nothing",
    );
  });

  it("is the only token a theme gives a percentage", () => {
    const share = Token.vars("slotRunTheme", { part: "5%", edge: "5px" });

    expect(thrown(() => untyped(Token.theme)(share, { edge: "5%" }))).toBe(
      'InvalidValue Token.theme: slotRunTheme.edge: "5%" is not taken. It takes a length that is no percentage.',
    );
    expect(thrown(() => Token.theme(share, { part: "5px" }))).toBe("nothing");
  });

  it("and a dynamic property of percentages is a percentage", () => {
    const drag = Token.dynamic("slotRunDrag", { unit: "%", initial: 0 });

    expect(thrown(() => make({ borderBlockStartWidth: drag }))).toBe(
      "InvalidValue borderBlockStartWidth: a length that may be a percentage is not taken. It takes a length that is no percentage.",
    );
    expect(thrown(() => make({ insetInlineStart: drag }))).toBe("nothing");
  });
});

describe("a value one of several percentages is", () => {
  it("is a percentage, which a key of numbers and percentages takes", () => {
    expect(css({ zoom: Css.when([[Cond.dark, "10%"]], "20%") })).toContain(
      "{zoom:if(media(prefers-color-scheme:dark):10%;else:20%)}",
    );
    expect(css({ fontStretch: Css.randomItem("60%", "70%") })).toContain(
      "{font-stretch:random-item(auto,60%,70%)}",
    );
    expect(thrown(() => make({ zoom: untyped(Css.when)([[Cond.dark, "10px"]], "20%") }))).toBe(
      'InvalidValue zoom: a length is not taken. It takes a number, a percentage, "normal".',
    );
  });
});

describe("what else the run refuses as the types do", () => {
  it("a negative width of a query, where it is made", () => {
    expect(thrown(() => untyped(Cond.minWidth)("-1px"))).toBe(
      'InvalidValue Cond.minWidth: "-1px" is not taken. A width is a plain decimal above 0 with its unit, rem or px, written one way: "48rem", "37.5rem".',
    );
    expect(thrown(() => untyped(Cond.minInlineSize)(Cond.mark("slotRow"), "-1px"))).toMatch(
      /^InvalidValue Cond\.minInlineSize: "-1px" is not taken\./,
    );
    expect(Cond.minWidth("48rem")).toBe("@min-width:48rem");
  });

  it("a test of a local token's default, which never holds", () => {
    const own = Token.local("slotRunOwn", { tone: Css.ident("quiet") });

    expect(
      thrown(() =>
        untyped(Css.when)([[untyped(Cond.ownToken)(own.tone, Css.ident("quiet")), "1px"]], "2px"),
      ),
    ).toBe(
      "InvalidValue Cond.ownToken: the default of slotRunOwn.tone, quiet is not taken. A token of Token.local has no value where no element sets it, so a test of its default never holds: test another value, or give the default to Token.vars.",
    );
    expect(
      thrown(() => Css.when([[Cond.ownToken(own.tone, Css.ident("loud")), "1px"]], "2px")),
    ).toBe("nothing");
  });
});

describe("the build's baseline, by the kind of a value and the key it is set on", () => {
  it("holds a kind fewer engines read in a key: Css.reversed, and a number in cx", () => {
    const reversed = { counterReset: Css.seq(Css.reversed(Css.ident("item")), 10) };

    holdTo(1);

    expect(thrown(() => make(reversed))).toBe("nothing");
    expect(thrown(() => make({ cx: 5 }))).toBe("nothing");

    holdTo(2);

    expect(thrown(() => make(reversed))).toMatch(
      /^InvalidValue counterReset: the sequence is not taken\. Firefox alone reads it, and this build takes what 2 /,
    );
    expect(thrown(() => make({ counterReset: Css.reversed(Css.ident("item")) }))).toMatch(
      /^InvalidValue counterReset: a reversed is not taken\. Firefox alone reads it/,
    );
    expect(thrown(() => make({ cx: 5 }))).toMatch(
      /^InvalidValue cx: 5 is not taken\. Chromium alone reads it/,
    );
    expect(thrown(() => make({ cx: "5px" }))).toBe("nothing");
  });

  it("holds a calculation by the kind of the whole value", () => {
    holdTo(3);

    expect(thrown(() => make({ cx: Css.times("7px", Css.siblingIndex) }))).toBe("nothing");
    expect(thrown(() => make({ strokeWidth: Css.times("7px", Css.progress(1, 0, 2)) }))).toBe(
      "nothing",
    );
    expect(thrown(() => make({ cx: Css.times(2, Css.siblingIndex) }))).toMatch(
      /^InvalidValue cx: /,
    );
  });

  it("holds a number that may round to 0 in a line of a grid", () => {
    holdTo(3);

    expect(thrown(() => make({ gridColumnStart: Css.plus(0.2, 0) }))).toMatch(
      /^InvalidValue gridColumnStart: calc\(\) of numbers is not taken\. Firefox and WebKit alone read it/,
    );
    expect(thrown(() => make({ gridColumnStart: Css.progress(1, 0, 20) }))).toMatch(
      /^InvalidValue gridColumnStart: progress\(\) is not taken\. Firefox and WebKit alone read it/,
    );
    expect(thrown(() => make({ gridColumnStart: 2 }))).toBe("nothing");
  });

  it("holds a fill rule of shape() in offsetPath", () => {
    const outline = Css.shape(
      ["0px", "0px"],
      [{ line: { to: ["7px", "7px"] } }, "close"],
      "evenodd",
    );

    holdTo(3);

    expect(thrown(() => make({ clipPath: outline }))).toBe("nothing");
    expect(thrown(() => make({ offsetPath: outline }))).toMatch(
      /^InvalidValue offsetPath: shape\(\) with a fill rule is not taken\. Chromium and WebKit alone read it/,
    );
  });

  it("holds a call of a custom function to the engines that read it in the key", () => {
    const f = CustomFunction.make({ a: "length" }, "length", (p) => p.a);

    const nested = () =>
      make({ columnHeight: CustomFunction.call(f, { a: CustomFunction.call(f, { a: "3px" }) }) });

    expect(thrown(nested)).toBe(
      "InvalidValue columnHeight: a call of a custom function given to another's argument is not taken. No engine reads it here: WebKit reads it, and Chromium reads the key.",
    );
    expect(thrown(() => make({ columnHeight: CustomFunction.call(f, { a: "3px" }) }))).toBe(
      "nothing",
    );
  });
});

it("derives a nonnegative inner radius from two lengths", () => {
  expect(css({ borderRadius: Css.innerRadius("9px", "4px") })).toContain("max(0px,9px - 4px)");

  for (const invalid of ["-1px", "10%", "1s", 0]) {
    expect(thrown(() => untyped(Css.innerRadius)("9px", invalid))).toContain("Css.innerRadius");
  }
});

it("refuses contradictory sizes only where both constraints hold", () => {
  expect(
    thrown(() =>
      Look.merge(Look.make({ minInlineSize: "60px" }), Look.make({ maxInlineSize: "40px" })),
    ),
  ).toContain("BoxConstraints");
  expect(
    thrown(() =>
      make({
        minBlockSize: { rest: "10px", [Cond.minWidth("20rem")]: "50px" },
        maxBlockSize: { rest: "20px", [Cond.minWidth("20rem")]: "60px" },
      }),
    ),
  ).toBe("nothing");
  expect(thrown(() => make({ minBlockSize: "1rem", maxBlockSize: 0 }))).toContain("BoxConstraints");
  expect(thrown(() => make({ minInlineSize: "10rem", maxInlineSize: "20px" }))).toBe("nothing");
});

it("checks minimum and maximum sizes across recipe variants", () => {
  const part = Part.make("slots/Box", Part.noFacts);
  const base = Look.make({ minInlineSize: "200px" });
  expect(
    thrown(() =>
      Recipe.make(part, {
        base,
        variants: { tight: { on: Look.make({ maxInlineSize: "100px" }) } },
      }),
    ),
  ).toContain("BoxConstraints");
  expect(() =>
    Recipe.make(part, {
      base,
      variants: { tight: { on: Look.make({ minInlineSize: "40px", maxInlineSize: "100px" }) } },
    }),
  ).not.toThrow();
});

it("retains percentage restrictions through a type scale", () => {
  const size = TypeScale.make({ pct: "120%", fixed: "12px" });
  expect(thrown(() => make({ borderSpacing: size.pct }))).toContain("percentage");
  expect(css({ borderSpacing: size.fixed })).toContain("border-spacing:12px");
});
