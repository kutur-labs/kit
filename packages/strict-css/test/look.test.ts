// What a style module refuses when it runs. The types reject each of these programs where they
// can; these are the ones behind a cast, and the text a template literal type cannot bound.

import { describe, expect, it } from "@effect/vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Refusal from "../src/Refusal.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Style from "../src/Style.ts";
import * as Token from "../src/Token.ts";
import { fresh } from "./fresh.ts";
import { thrown } from "./thrown.ts";

// SAFETY: these tests hand a constructor what its types refuse, as a cast or a JavaScript caller
// does, to read what it does with it.
const behindCast = <T>(written: T) => written as never;

const classOf = (look: Look.Look<string>) => Style.root(look).tokens.join(" ");

describe("a look's classes", () => {
  it("are the same for the same declaration wherever it is made, and differ for another", () => {
    const first = Look.make({ color: "#123456", opacity: 0.5 });
    const second = Look.make({ opacity: 0.5, color: "#123457" });
    const [color, opacity] = classOf(first).split(" ");

    expect(classOf(second).split(" ")).toContain(opacity);
    expect(classOf(second).split(" ")).not.toContain(color);
  });

  it("are one per name of a scale", () => {
    const steps = Look.each(["sm", "lg"], (name) => ({ rowGap: name === "sm" ? "1px" : "2px" }));

    expect(classOf(steps.sm)).toMatch(/^gr\d[\da-z]{5}$/);
    expect(classOf(steps.lg)).not.toBe(classOf(steps.sm));
  });
});

describe("text the types cannot bound", () => {
  it.each([
    ["a hex with a letter that is no digit", { color: "#zzz" }],
    ["a hex of five digits", { color: "#12345" }],
    ["a declaration after a value", { color: "#fff;position:fixed" }],
    ["a number with an exponent", { inlineSize: "1e3rem" }],
    ["a number that is none", { inlineSize: "Infinityrem" }],
    ["a space before a number", { inlineSize: " 1rem" }],
    ["a negative time", { transitionDuration: "-5s" }],
    ["a rule after a value", { blockSize: "1px}body{display:none" }],
    ["a comment", { rotate: "1deg/**/" }],
  ])("refuses %s", (_, input) => {
    expect(thrown(() => Look.make(behindCast(input)))).toMatch(/^InvalidValue /);
  });

  it("escapes a font's name and a string, so neither ends its rule", () => {
    fresh();
    Look.make({ fontFamily: Css.fontStack("x;} body{display:none", "system-ui") });
    Look.pseudo("::before", { content: Css.str('"}</style>\\') });

    const text = Sheet.css();

    expect(text).toContain(String.raw`font-family:"x\3b \7d  body\7b display:none",system-ui}`);
    expect(text).toContain(String.raw`content:"\22 \7d \3c /style\3e \5c "}`);
    // Two rules and their layer: nothing in the text opened or closed another.
    expect(text.match(/[{}]/g)).toHaveLength(6);
  });

  it("refuses a composed value forged with a second declaration in it, where the look is made", () => {
    fresh();

    expect(
      thrown(() =>
        Look.make({
          color: behindCast({
            "~strict-css/value": "color",
            tree: ["red;}body{display:none"],
            math: false,
            reads: [],
          }),
        }),
      ),
    ).toBe("InvalidValue color");
    // Nothing of it is left for a stylesheet to write.
    expect(Sheet.css()).toBe("");
  });

  it.each([
    ["a selector that ends its rule", { own: ["){}*{display:none}.x:where("] }],
    ["a query that holds a rule", { at: ["@media all{*{display:none}}@media all"] }],
    ["a query that is none", { at: ["*{display:none}"] }],
    ["a selector around the element that ends its rule", { around: [["}*{display:none}"]] }],
  ])("refuses a condition forged with %s", (_, where) => {
    fresh();

    const forged = behindCast({
      "~strict-css/when": { at: [], own: [], around: [], reads: [], page: false, ...where },
      value: 0,
    });

    expect(thrown(() => Look.make({ opacity: [1, forged] }))).toBe("InvalidValue a condition");
    expect(Sheet.css()).toBe("");
  });
});

describe("a value behind a cast", () => {
  it.each([
    ["a color name", { color: "red" }],
    ["a number where a length goes", { paddingInline: 8 }],
    ["a composed value of another kind", { inlineSize: Css.mix("#fff", 50, "#000") }],
    ["an object that is no value", { color: { css: "red" } }],
    ["null", { color: null }],
    ["a keyword of another property", { display: "pointer" }],
    ["a name where keyframes go", { animationName: "spin" }],
    ["a second value at rest", { color: ["#fff", "#000"] }],
    ["a value at rest after a step", { color: [Cond.hover("#fff"), "#000"] }],
    ["an empty cascade", { color: [] }],
  ])("refuses %s", (_, input) => {
    expect(thrown(() => Look.make(behindCast(input)))).toMatch(/^InvalidValue /);
  });

  it("names the key and what the key takes", () => {
    expect(() => Look.make(behindCast({ display: "flexx" }))).toThrow(
      /display: "flexx" is not taken\. It takes "block", "inline"/,
    );
  });

  it("says what to write for a shorthand and a physical name, and refuses an unknown key", () => {
    expect(() => Look.make(behindCast({ padding: "1rem" }))).toThrow(
      /Write paddingBlock and paddingInline\./,
    );
    expect(() => Look.make(behindCast({ left: 0 }))).toThrow(/Write insetInlineStart\./);
    expect(() => Look.make(behindCast({ colour: "#fff" }))).toThrow(
      /the key "colour" is not taken\. It is not a property a look sets\./,
    );
  });

  it("refuses a cascade, a fact and an unknown stop inside keyframes", () => {
    const placed = Part.facts({ vars: { anchorWidth: "length" } }).vars;

    expect(() => Look.keyframes(behindCast({ from: { opacity: [0, Cond.hover(1)] } }))).toThrow(
      /A frame holds values, not cascades/,
    );
    expect(() => Look.keyframes(behindCast({ from: { inlineSize: placed.anchorWidth } }))).toThrow(
      /A frame reads no fact of a part/,
    );
    expect(thrown(() => Look.keyframes(behindCast({ start: { opacity: 0 } })))).toMatch(
      /^InvalidValue /,
    );
  });

  it("refuses what a constructor of Css does not take", () => {
    expect(thrown(() => Css.mix("#fff", Number.NaN, "#000"))).toBe("InvalidValue Css.mix");
    expect(thrown(() => Css.mix("#fff", 101, "#000"))).toBe("InvalidValue Css.mix");
    expect(thrown(() => Css.plus("1px", behindCast("1ms")))).toBe("InvalidValue Css.plus");
    expect(thrown(() => Css.times(behindCast("#fff"), 2))).toBe("InvalidValue Css.times");
    expect(thrown(() => Css.props(behindCast("colour")))).toBe("InvalidValue Css.props");
    expect(thrown(() => Css.system(behindCast("Canvas;")))).toMatch(/^InvalidValue /);
    expect(thrown(() => Css.rgb(0, 0, Number.POSITIVE_INFINITY))).toMatch(/^InvalidValue /);
    expect(thrown(() => Css.tracks(["1fr"], 1.5))).toBe("InvalidValue Css.tracks");
    expect(thrown(() => Css.mix("#fff", 50, "#000", behindCast("hsl")))).toBe(
      "InvalidValue Css.mix",
    );
    expect(thrown(() => Css.durations("1s", behindCast("1px")))).toBe("InvalidValue Css.durations");
    expect(thrown(() => Css.xy("1px", behindCast("center")))).toBe("InvalidValue Css.xy");
    expect(thrown(() => Css.inset(behindCast("1px) fill(")))).toBe("InvalidValue Css.inset");
    expect(thrown(() => Css.round("1px", behindCast("1s")))).toBe("InvalidValue Css.round");
    expect(thrown(() => Css.scroll(behindCast("self) x(")))).toBe("InvalidValue Css.scroll");
    expect(thrown(() => Css.superellipse(-1))).toBe("InvalidValue Css.superellipse");
    expect(thrown(() => Css.over("1px", 0))).toBe("InvalidValue Css.over");
    expect(thrown(() => Css.over("1px", behindCast("2px")))).toBe("InvalidValue Css.over");
    expect(thrown(() => Css.linearGradient(behindCast("to right, red"), "#000", "#fff"))).toBe(
      "InvalidValue Css.linearGradient",
    );
    // A bound of a track is no whole track.
    expect(thrown(() => Css.minmax(0, behindCast(Css.minmax(0, "1fr"))))).toBe(
      "InvalidValue Css.minmax",
    );
  });

  it("refuses a query of a value that a build would name", () => {
    const ink = Token.vars("lookTestQuery", { ink: "#111111" }).ink;

    expect(thrown(() => Cond.minResolution(0))).toBe("InvalidValue Cond.minResolution");
    expect(
      thrown(() =>
        Cond.supports("maskImage", behindCast(Css.linearGradient("right", ink, "transparent"))),
      ),
    ).toBe("InvalidValue Cond.supports(maskImage)");
  });
});

describe("a condition behind a cast", () => {
  it("refuses a state or a mark whose name could not be an attribute or a class", () => {
    expect(thrown(() => Cond.state('open"],body[x="'))).toBe("InvalidValue Cond.state");
    expect(thrown(() => Cond.state("side", 'top"]'))).toBe("InvalidValue Cond.state");
    expect(thrown(() => Cond.mark("row *"))).toBe("InvalidValue Cond.mark");
    expect(thrown(() => Cond.aria(behindCast("label")))).toBe("InvalidValue Cond.aria");
    expect(thrown(() => Cond.minWidth(-1))).toBe("InvalidValue Cond.minWidth");
    expect(thrown(() => Cond.supports("display", behindCast("grid) or (x:y")))).toMatch(
      /^InvalidValue /,
    );
  });

  it("refuses a query where a selector goes", () => {
    // One query has its opposite. Two joined, or a rule that is no query, have none.
    expect(thrown(() => Cond.not(Cond.all(Cond.reducedMotion, Cond.coarse)))).toBe(
      "InvalidValue Cond.not",
    );
    expect(thrown(() => Cond.not(Cond.starting))).toBe("InvalidValue Cond.not");
    expect(thrown(() => Cond.has(behindCast(Cond.all(Cond.hover, Cond.coarse))))).toBe(
      "InvalidValue Cond.has",
    );
    expect(thrown(() => Cond.has(behindCast(Cond.state("open"))))).toBe("InvalidValue Cond.has");
    expect(thrown(() => Cond.mark("row").within(behindCast(Cond.starting)))).toBe(
      "InvalidValue Cond.mark.within",
    );
  });
});

describe("several looks as one", () => {
  it("keeps the last class of each key, and the facts every look reads", () => {
    const base = Look.make({ color: "#111111", opacity: 0.5 });
    const over = Look.make({ color: "#222222" });
    const dims = Look.make({ scale: [1, Cond.state("disabled")(0.5)] });
    const [, opacity = ""] = classOf(base).split(" ");

    expect(classOf(Look.all(base, over))).toBe(`${classOf(over)} ${opacity}`);
    // The fact rides along: the merged look is refused where the element lacks the state.
    expect(thrown(() => Style.root(behindCast(Look.all(base, dims))))).toBe(
      "StyleViolation Denied",
    );
  });

  it("keeps a group's tombstones, so the merged look still removes an earlier look's longhand", () => {
    const start = Look.make({ paddingInlineStart: "1px" });
    const both = Look.all(Look.make({ color: "#111111" }), Look.make({ paddingInline: "2px" }));

    expect(classOf(start)).toMatch(/^pds\d/);
    // After it, the group wins and the longhand's class is gone.
    expect(Style.root(start, both).tokens.join(" ")).toMatch(/^co\d\w+ pin\d\w+$/);
    // Before it, the longhand draws over the group.
    expect(Style.root(both, start).tokens.join(" ")).toMatch(/^co\d\w+ pin\d\w+ pds\d\w+$/);
  });

  it("refuses what is no look", () => {
    expect(thrown(() => Look.all(behindCast("mt-4")))).toBe("InvalidValue Look.all");
    expect(thrown(() => Look.all(behindCast({ color: "#111111" })))).toBe("InvalidValue Look.all");
  });
});

describe("a declaration that never draws", () => {
  it("refuses a longhand set before its group in one look", () => {
    expect(thrown(() => Look.make({ paddingInlineStart: "1rem", paddingInline: "2rem" }))).toBe(
      "Unreachable paddingInlineStart",
    );
    // After its group, the longhand draws over it.
    expect(classOf(Look.make({ paddingInline: "2rem", paddingInlineStart: "1rem" }))).toMatch(
      /^pin\d\w+ pds\d\w+$/,
    );
  });

  it("refuses one condition twice in a cascade", () => {
    expect(thrown(() => Look.make({ opacity: [1, Cond.hover(0.5), Cond.hover(0.8)] }))).toBe(
      "Unreachable opacity",
    );
  });
});

describe("tokens", () => {
  it("take the same group again, and refuse the group's name with other defaults", () => {
    const first = Token.vars("lookTestSame", { ink: "#111111" });

    expect(classOf(Look.make({ color: Token.vars("lookTestSame", { ink: "#111111" }).ink }))).toBe(
      classOf(Look.make({ color: first.ink })),
    );
    expect(thrown(() => Token.vars("lookTestSame", { ink: "#222222" }))).toBe(
      "Clash the token lookTestSame.ink",
    );
  });

  it("refuse a dynamic property's name with another unit", () => {
    Token.dynamic("lookTestLevel", "%", 0);

    expect(thrown(() => Token.dynamic("lookTestLevel", "px", 0))).toMatch(/^Clash /);
    expect(thrown(() => Token.dynamic("lookTestOther", behindCast("pt"), 0))).toMatch(
      /^InvalidValue /,
    );
    expect(thrown(() => Token.dynamic("lookTestNaN", "px", Number.NaN))).toMatch(/^InvalidValue /);
  });

  it("refuse a default under an element's state, and steps on a default that reads a token", () => {
    const base = Token.vars("lookTestBase", { ink: "#111111" });

    expect(() =>
      Token.vars("lookTestHover", behindCast({ ink: ["#fff", Cond.hover("#000")] })),
    ).toThrow(/conditions of the page/);
    expect(() =>
      Token.vars("lookTestSteps", { ink: [base.ink, Cond.forcedColors("#000000")] }),
    ).toThrow(/takes no steps/);
    expect(thrown(() => Token.vars("look-test", { ink: "#111111" }))).toMatch(/^InvalidValue /);
    // A default is declared at the root, so it has a value at rest.
    expect(
      thrown(() =>
        Token.vars("lookTestRestless", behindCast({ ink: [Cond.forcedColors("#000000")] })),
      ),
    ).toBe("InvalidValue Token.vars: lookTestRestless.ink");
  });

  it("refuse a theme that sets a token to a value that reads it", () => {
    const tone = Token.vars("lookTestTone", { base: "#111111" });

    expect(thrown(() => Token.theme(tone, { base: Css.mix(tone.base, 50, "#000000") }))).toBe(
      "SelfReference lookTestTone.base",
    );
    expect(thrown(() => Token.theme(tone, behindCast({ accent: "#000000" })))).toBe(
      "InvalidValue Token.theme",
    );
  });
});

describe("a number a browser would drop", () => {
  it.each([
    ["a weight above 1000", { fontWeight: 12_345 }],
    ["a layer that is no whole number", { zIndex: 1.5 }],
    ["an order that is no whole number", { order: 1.5 }],
    ["an opacity above 1", { opacity: 7 }],
    ["a growth below 0", { flexGrow: -1 }],
    ["a line height below 0", { lineHeight: -2 }],
    ["a size below 0", { blockSize: "-1px" }],
    ["a padding below 0, by its group", { paddingInline: "-1rem" }],
    ["a radius below 0", { borderRadius: "-4px" }],
    ["a grid line 0", { gridRowStart: 0 }],
    ["a step of a cascade below 0", { rowGap: ["1px", Cond.hover("-1px")] }],
  ])("is refused: %s", (_, input) => {
    expect(thrown(() => Look.make(behindCast(input)))).toMatch(/^InvalidValue /);
  });

  it("is refused in a shadow's blur and a color's channels, which no key holds", () => {
    expect(thrown(() => Css.shadow({ blur: "-2px", color: "#000000" }))).toBe(
      "InvalidValue Css.shadow",
    );
    expect(thrown(() => Css.rgb(300, 0, 0))).toBe("InvalidValue Css.rgb");
    expect(thrown(() => Css.oklch(1.2, 0.1, 30))).toBe("InvalidValue Css.oklch");
  });

  it("says what the key takes", () => {
    const refusal = (run: () => void): string => {
      try {
        run();
      } catch (cause) {
        return cause instanceof Refusal.InvalidValue ? cause.message : String(cause);
      }

      return "nothing";
    };

    expect(refusal(() => Look.make(behindCast({ fontWeight: 12_345 })))).toBe(
      "fontWeight: 12345 is not taken. It takes 1 or more, 1000 or less.",
    );
    expect(refusal(() => Look.make(behindCast({ gridRowStart: 0 })))).toBe(
      "gridRowStart: 0 is not taken. It takes a whole number, not 0.",
    );
  });

  it("leaves the numbers a browser reads as they were: the ends of a range, and a margin below 0", () => {
    fresh();
    Look.make({
      opacity: [0, Cond.hover(1)],
      fontWeight: 1000,
      zIndex: -1,
      marginInline: "-1rem",
      translate: Css.xy(0, "-1px"),
      outlineOffset: "-2px",
      // A calculation's number is the browser's to find.
      blockSize: Css.minus("1rem", "2rem"),
    });

    expect(Sheet.css()).toContain("{margin-inline:-1rem}");
    expect(Sheet.css()).toContain("{z-index:-1}");
    expect(Sheet.css()).toContain("{block-size:calc(1rem - 2rem)}");
  });
});

describe("a clash", () => {
  it("of two tokens under one name says to rename one", () => {
    Token.vars("clashTestInk", { fg: "#111111" });

    const refusal = (() => {
      try {
        Token.vars("clashTestInk", { fg: "#222222" });
      } catch (cause) {
        return cause instanceof Refusal.Clash ? cause : undefined;
      }

      return undefined;
    })();

    expect(refusal?.message).toMatch(
      /^Two contents are named the token clashTestInk\.fg: .* Rename one of them\.$/,
    );
    expect(refusal?.hashed).not.toBe(true);
  });
});

describe("several conditions at once", () => {
  it("are one condition of all of them, however many", () => {
    fresh();
    Look.make({
      opacity: [
        1,
        Cond.all(Cond.hover, Cond.hoverable, Cond.not(Cond.disabled), Cond.state("open"))(0.5),
      ],
    });

    expect(Sheet.css()).toContain("@media (hover:hover){.op");
    expect(Sheet.css()).toMatch(/:where\(:hover:not\(:disabled\)\[data-open\]\)\{opacity:\.5\}/);
  });

  it("are refused when there is one alone", () => {
    // The types take two or more: this is the call behind a cast.
    const one: (cond: typeof Cond.hover) => void = behindCast(Cond.all);

    expect(thrown(() => one(Cond.hover))).toBe("InvalidValue Cond.all");
  });

  it("read a viewport narrower than a width as the opposite of one at least as wide", () => {
    fresh();
    Look.make({ display: ["grid", Cond.maxWidth(40)("block")] });

    expect(Sheet.css()).toMatch(
      /^@layer sc\{\.(di\d\w{5})\{display:grid\}@media \(width<40rem\)\{\.\1\{display:block\}\}\}$/,
    );
  });
});

describe("values added for a button", () => {
  it("draws a gradient as a background, and a color by lightness, chroma and hue", () => {
    fresh();
    Look.make({
      backgroundImage: Css.linearGradient("bottom", "#ffffff", Css.oklch(0.7, 0.1, 250, 0.5)),
    });

    expect(Sheet.css()).toContain(
      "{background-image:linear-gradient(to bottom,#fff,oklch(.7 .1 250/.5))}",
    );
  });
});

describe("the stylesheet of some looks", () => {
  it("has their rules and what they read, and no other look's", () => {
    const shade = Token.vars("someLooksShade", { edge: "#0b0c0d" });
    const edged = Look.make({ outlineColor: shade.edge });
    const other = Look.make({ cursor: "grab" });
    const css = Sheet.css(edged, [false, undefined]);

    expect(css).toMatch(
      /^@layer sc\{:root\{--x\w{6}:#0b0c0d\}\.oc\d\w{5}\{outline-color:var\(--x\w{6}\)\}\}$/,
    );
    expect(Sheet.css(other)).toMatch(/^@layer sc\{\.cu\d\w{5}\{cursor:grab\}\}$/);
    // With no look named, every look made.
    expect(Sheet.css()).toContain("{cursor:grab}");
    expect(Sheet.css()).toContain("{outline-color:");
  });
});
