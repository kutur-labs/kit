// What the engines decided, held when a style module runs: test/types/engines.ts holds the same
// in the types. Each case here is one r3's verification found the table wrong about, either way.
import { afterEach, describe, expect, it } from "vitest";

import { takesKind } from "../scripts/engine-functions.ts";
import answers from "../scripts/engines.json" with { type: "json" };
import { inventory } from "../scripts/inventory.ts";
import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import { holdTo } from "../src/internal/baseline.ts";
import { functionEngines, keyedEngines } from "../src/internal/functions.ts";
import { pathProblem } from "../src/internal/path.ts";
import { longhands } from "../src/internal/properties.ts";
import { inapplicable, kebab } from "../src/internal/table.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

const make = untyped(Look.make);

const cssOf = (fields: Parameters<typeof make>[0]): string => {
  const look: Look.Any = make(fields);

  return Sheet.css(look);
};

describe("a key the engines read and the data lacks", () => {
  it("is written under the prefixed name, where no engine reads another", () => {
    const css = cssOf({
      tapHighlightColor: "#102030",
      textSecurity: "disc",
      boxOrient: "block-axis",
    });

    expect(css).toContain("{-webkit-tap-highlight-color:#102030}");
    expect(css).toContain("{-webkit-text-security:disc}");
    expect(css).toContain("{-webkit-box-orient:block-axis}");
    expect(css).not.toMatch(/[{;]tap-highlight-color:/);
  });

  it("is named by a transition under that name too", () => {
    expect(
      Sheet.css(Motion.transitions(Motion.move(Css.props("tapHighlightColor"), "0s"))),
    ).toContain("{transition-property:-webkit-tap-highlight-color}");
  });

  it("takes a keyword the data spells another way, and one the data gives no property", () => {
    const css = cssOf({
      positionVisibility: "anchors-visible",
      animationTrigger: "none",
      positionTryFallbacks: "block-start",
      scale: "50%",
      gridAutoColumns: "1fr",
    });

    expect(css).toContain("{position-visibility:anchors-visible}");
    expect(css).toContain("{animation-trigger:none}");
    expect(css).toContain("{position-try-fallbacks:block-start}");
    expect(css).toContain("{scale:50%}");
    expect(css).toContain("{grid-auto-columns:1fr}");
  });

  it("has the three baseline properties as keys, and under verticalAlign what every engine reads", () => {
    const css = cssOf({
      alignmentBaseline: "central",
      baselineShift: "sub",
      baselineSource: "first",
    });

    expect(css).toContain("{alignment-baseline:central}");
    expect(css).toContain("{baseline-shift:sub}");
    expect(css).toContain("{baseline-source:first}");
    expect(cssOf({ verticalAlign: "middle" })).toContain("{vertical-align:middle}");
    // Firefox alone reads these under vertical-align.
    expect(thrown(() => make({ verticalAlign: "first" }))).toMatch(/^InvalidValue verticalAlign: /);
    expect(thrown(() => make({ verticalAlign: "central" }))).toMatch(
      /^InvalidValue verticalAlign: /,
    );
  });

  it("refuses the two halves of a background's position by the key that sets both", () => {
    expect(thrown(() => make({ backgroundPositionX: "1px" }))).toBe(
      'InvalidValue Look.make: the key "backgroundPositionX" is not taken. Write backgroundPosition.',
    );
  });
});

describe("a number an engine drops", () => {
  it.each(["zIndex", "order", "orphans", "widows", "columnCount", "mathDepth", "lineClamp"])(
    "%s: 1e21, which is written with an exponent",
    (key) => {
      expect(thrown(() => make({ [key]: 1e21 }))).toBe(
        `InvalidValue ${key}: 1e+21 is not taken. It takes a whole number${key === "zIndex" || key === "order" || key === "mathDepth" ? "" : key === "orphans" || key === "widows" || key === "columnCount" || key === "lineClamp" ? ", 1 or more" : ""}.`,
      );
    },
  );

  it("takes the largest whole number that is written in digits", () => {
    expect(cssOf({ zIndex: 999999999999999900000 })).toContain("{z-index:999999999999999900000}");
  });

  it("a feature set to a part of one, and a size of an anchor as a flex basis", () => {
    expect(thrown(() => untyped(Css.feature)("liga", 1.5))).toBe(
      "InvalidValue Css.feature: 1.5 is not taken. A feature is set to a whole number, 0 or more: 0 is off and 1 is on.",
    );
    expect(thrown(() => untyped(Css.feature)("liga", -1))).toMatch(
      /^InvalidValue Css\.feature: -1 /,
    );
    expect(
      cssOf({
        fontFeatureSettings: Css.feature("liga", 2),
        fontVariationSettings: Css.axis("wght", 1.5),
      }),
    ).toContain('{font-variation-settings:"wght" 1.5}');
    expect(thrown(() => make({ flexBasis: Css.anchorSize("inline") }))).toBe(
      "InvalidValue flexBasis: a size of an anchor is not taken. Css.anchorSize is read by the insets, the sizes and the margins.",
    );
    expect(cssOf({ inlineSize: Css.anchorSize("inline") })).toContain("anchor-size(inline)");
  });

  it("a channel of a color outside its range, as the types refuse it", () => {
    expect(thrown(() => untyped(Css.oklch)(2, 0.1, 40))).toMatch(/^InvalidValue Css\.oklch: 2 /);
    expect(thrown(() => untyped(Css.rgb)(300, 0, 0))).toMatch(/^InvalidValue Css\.rgb: 300 /);
    expect(cssOf({ color: Css.rgb(255, 254.5, 0) })).toContain("{color:rgb(255 254.5 0)}");
    expect(cssOf({ color: Css.oklch(1, 0.4, 40, 0.5) })).toContain("{color:oklch(1 .4 40/.5)}");
  });
});

describe("a name a property keeps for itself", () => {
  it.each([
    ["containerName", "and"],
    ["containerName", "or"],
    ["containerName", "not"],
    ["gridRowStart", "span"],
    ["gridColumnEnd", "SPAN"],
  ])("%s refuses the name %s", (key, name) => {
    expect(thrown(() => make({ [key]: untyped(Css.ident)(name) }))).toMatch(
      new RegExp(`^InvalidValue ${key}: the name "${name}" is not taken\\. The property keeps `),
    );
  });

  it("takes any other name there, and refuses a keyword of CSS in any case", () => {
    expect(
      cssOf({ containerName: Css.ident("android"), gridRowStart: Css.ident("spanner") }),
    ).toContain("{container-name:android}");
    expect(thrown(() => untyped(Css.ident)("None"))).toMatch(/^InvalidValue Css\.ident: "None" /);
    expect(thrown(() => untyped(Css.ident)("revert-rule"))).toMatch(/^InvalidValue Css\.ident: /);
    expect(thrown(() => untyped(Css.dashed)("--a"))).toMatch(/^InvalidValue Css\.dashed: /);
  });
});

// test/browser/values.test.ts asks each engine that reads `d` for the same verdicts.
describe("the data of a path", () => {
  it.each([
    "M0 0L1 1z",
    "M0 0 a1 1 0 011 1",
    "M.5.5-1-1",
    "M0 0 1 1 2 2Z M1,1",
    " M 0 0 C1 1 2 2 3 3 4 4 5 5 6 6 z ",
    "m1e2-1E-1h3v-4q1 1 2 2t3,3s1 1 2 2",
  ])("%s is a path", (data) => {
    expect(pathProblem(data)).toBeUndefined();
    expect(cssOf({ d: untyped(Css.path)(data) })).toContain("{d:path(");
  });

  it.each([
    ["M", "lacks a number"],
    ["M 0", "lacks a number"],
    ["M 0 0 L", "lacks a number"],
    ["M0,0 a1 1 0 2 0 1 1", "lacks a number"],
    ["M1-1.5.5e1", "lacks a number"],
    ["M0 0 C1 1 2 2 3 3 4 4", "lacks a number"],
    ["M0 0 banana", "is no command of a path"],
    ["M0 0,L1 1", "is no command of a path"],
    ["M0 0 L1 1,", "is no command of a path"],
    ["M1. 2.", "lacks a number"],
    ["L 1 1", "It starts with a move"],
    ["", "It starts with a move"],
  ])("%s is none: %s", (data, why) => {
    expect(pathProblem(data)).toContain(why);
    expect(thrown(() => untyped(Css.path)(data))).toMatch(/^InvalidValue Css\.path: /);
  });
});

describe("a pseudo-element takes what an engine applies to it", () => {
  it.each([
    ["::marker", "lineHeight", 2],
    ["::marker", "letterSpacing", "1px"],
    ["::marker", "textTransform", "uppercase"],
    ["::marker", "cursor", "pointer"],
    ["::placeholder", "textAlign", "center"],
    ["::placeholder", "caretColor", "#102030"],
    ["::placeholder", "visibility", "hidden"],
    ["::first-line", "visibility", "hidden"],
  ])("%s takes %s", (pseudo, key, value) => {
    expect(thrown(() => make({ [pseudo]: { [key]: value } }))).toBe("nothing");
  });

  // S1: a pseudo-element's fill is a Surface's look, which it takes in place of its fields.
  it("::selection takes a Surface's fill and ink, and no fill of its own fields", () => {
    expect(
      thrown(() =>
        make({
          "::selection": Surface.own({ name: "selected", fill: "#102030", ink: "#ffffff" }),
        }),
      ),
    ).toBe("nothing");
    expect(thrown(() => make({ "::selection": { backgroundColor: "#102030" } }))).toBe(
      'InvalidValue Look.make: ::selection: the key "backgroundColor" is not taken. It is written by a Surface: Surface.make for a region others lie on, Surface.own for a control\'s fill and label, Surface.decor for a fill that holds no text. A pseudo-element takes a surface\'s look as its value: "::selection": Surface.own({ name, fill, ink }).',
    );
  });

  it.each([
    ["::selection", "strokeDasharray", "2px"],
    ["::selection", "fontWeight", 700],
    ["::marker", "inlineSize", "1px"],
    ["::target-text", "paddingBlock", "1px"],
    ["::backdrop", "float", "inline-start"],
  ])("%s refuses %s", (pseudo, key, value) => {
    expect(thrown(() => make({ [pseudo]: { [key]: value } }))).toMatch(
      new RegExp(
        `^InvalidValue Look\\.make: ${pseudo}: the key "${key}" is not taken\\. No browser applies it to ${pseudo}: `,
      ),
    );
  });

  it("takes a group where it takes each longhand of the group", () => {
    expect(inapplicable("::selection", "paddingBlock")).toBeDefined();
    expect(inapplicable("::first-letter", "paddingBlock")).toBeUndefined();
    expect(inapplicable("::before", "paddingBlock")).toBeUndefined();
  });
});

describe("the baseline of a build", () => {
  afterEach(() => {
    holdTo(0);
  });

  // Round 2: a key on a pseudo-element was held to the engines that read the key, and not to
  // those that apply it there.
  it("holds a key under a pseudo-element to the engines that apply it there", () => {
    const cases = [
      ["::placeholder", "paddingBlockStart", "Chromium alone applies it to ::placeholder"],
      ["::selection", "textEmphasisStyle", "Firefox alone applies it to ::selection"],
      ["::marker", "counterIncrement", "Firefox alone applies it to ::marker"],
      ["::placeholder", "paddingBlock", "Chromium alone applies it to ::placeholder"],
    ] as const;

    const value = {
      paddingBlockStart: "1px",
      textEmphasisStyle: "dot",
      counterIncrement: "none",
      paddingBlock: "1px",
    };

    for (const least of [0, 2, 3]) {
      holdTo(least);

      for (const [pseudo, key, said] of cases) {
        const end = thrown(() => make({ [pseudo]: { [key]: value[key] } }));

        expect(end === "nothing").toBe(least < 2);

        if (least >= 2) expect(end).toContain(said);
      }

      // A key every engine applies there is taken at every baseline.
      expect(thrown(() => make({ "::placeholder": { color: "#102030" } }))).toBe("nothing");
    }
  });

  // Round 3: on a line's pseudo-elements and a control's parts the engine step draws each key
  // (scripts/engine-drawn.ts), and a key is held to the engines that draw it there.
  it("holds a key the engine step draws to the engines that draw it", () => {
    const cases = [
      // Chromium draws an initial letter an edit of a stylesheet in place hid from the step.
      ["::first-letter", "initialLetter", 2, 3, "Chromium and WebKit alone"],
      ["::first-letter", "paddingInlineEnd", "1px", 3, "Firefox and WebKit alone apply it"],
      // Firefox and WebKit draw a hyphen's character, which the step's paragraph cannot show.
      ["::first-line", "hyphenateCharacter", "auto", 3, "Firefox and WebKit alone apply it"],
      // WebKit computes a first line's case and does not draw it.
      ["::first-line", "textTransform", "uppercase", 3, "Chromium and Firefox alone apply it"],
      // Chromium and WebKit compute no style for a slider's thumb, and draw these.
      ["::slider-thumb", "display", "none", 3, "Chromium and WebKit alone apply it"],
      // Firefox alone draws a thumb's padding.
      ["::slider-thumb", "paddingInlineStart", "1px", 2, "Firefox alone applies it"],
      // Chromium computes a scrollbar thumb's opacity and does not draw it; WebKit draws it.
      ["::scrollbar-thumb", "opacity", 0.5, 2, "WebKit alone applies it"],
      // Neither draws a scrollbar thumb's rotation, which Chromium computes.
      ["::scrollbar-thumb", "rotate", "45deg", 0, "No browser applies it to ::scrollbar-thumb"],
    ] as const;

    for (const least of [0, 2, 3]) {
      holdTo(least);

      for (const [pseudo, key, value, refusedFrom, said] of cases) {
        const end = thrown(() => make({ [pseudo]: { [key]: value } }));
        const refused = refusedFrom === 0 || least >= refusedFrom;

        expect(end === "nothing", `${pseudo} ${key} at ${least}: ${end}`).toBe(!refused);

        // Past the baseline that first refuses it, the key or the pseudo-element itself may be
        // refused first.
        if (least === refusedFrom) expect(end).toContain(said);
      }
    }
  });

  // Round 2: Firefox reads a path's numbers as doubles, Chromium and WebKit as floats, and the
  // limit of a float depends on how the number is written.
  it("holds a path's numbers to what that many engines keep", () => {
    const pathOf = untyped(Css.path);
    const kept = ["M0 0 L3.4028234663852886e38 0", "M0 0 L3.4028235e38 0", "M0 0 L1e-400 0"];

    const floatless = [
      ["M0 0 L1e39 0", "1e39: Firefox alone reads it"],
      [
        "M0 0 L340282340000000000000000000000000000000 0",
        "340282340000000000000000000000000000000: Firefox alone reads it",
      ],
      ["M0 0 L0.001e39 0", "0.001e39: Firefox alone reads it"],
      [
        "M0 0 L3402823466385.288598117041834e26 0",
        "3402823466385.288598117041834e26: Firefox and WebKit alone read it",
      ],
    ] as const;

    for (const least of [0, 2, 3]) {
      holdTo(least);

      expect(kept.map((data) => thrown(() => pathOf(data)))).toEqual(kept.map(() => "nothing"));

      for (const [data, said] of floatless) {
        const end = thrown(() => pathOf(data));

        expect(end !== "nothing").toBe(least > (said.includes("WebKit") ? 2 : 1));

        if (end !== "nothing") expect(end).toContain(said);
      }
    }
  });

  it("is off by default: a key one engine reads is taken", () => {
    expect(longhands.animationTrigger.engines).toBe("Chromium");
    expect(thrown(() => make({ animationTrigger: "none" }))).toBe("nothing");
  });

  it("refuses a key fewer engines read, with the engines that read it", () => {
    holdTo(2);

    expect(thrown(() => make({ animationTrigger: "none" }))).toBe(
      'InvalidValue Look.make: the key "animationTrigger" is not taken. Chromium alone reads it, and this build takes what 2 of the 3 engines read: the option engines.',
    );
    // Two engines read these, and three read the last.
    expect(thrown(() => make({ baselineSource: "first", tapHighlightColor: "#102030" }))).toBe(
      "nothing",
    );

    holdTo(3);

    expect(thrown(() => make({ baselineSource: "first" }))).toBe(
      'InvalidValue Look.make: the key "baselineSource" is not taken. Chromium and Firefox alone read it, and this build takes what 3 of the 3 engines read: the option engines.',
    );
    expect(thrown(() => make({ color: "#102030", display: "grid" }))).toBe("nothing");
  });

  it("refuses a keyword fewer engines read, of a key every engine reads", () => {
    expect(longhands.baselineShift.engines).toBeUndefined();
    expect(longhands.baselineShift.some?.["baseline"]).toBe("Chromium and WebKit");
    expect(longhands.baselineShift.some?.["center"]).toBe("Firefox");

    holdTo(3);

    expect(thrown(() => make({ baselineShift: "baseline" }))).toBe(
      'InvalidValue baselineShift: "baseline" is not taken. Chromium and WebKit alone read it, and this build takes what 3 of the 3 engines read: the option engines.',
    );
    expect(thrown(() => make({ baselineShift: "sub" }))).toBe("nothing");

    holdTo(2);

    expect(thrown(() => make({ baselineShift: "baseline" }))).toBe("nothing");
    expect(thrown(() => make({ baselineShift: "center" }))).toMatch(
      /^InvalidValue baselineShift: "center" is not taken\. Firefox alone reads it/,
    );
  });

  it("refuses the least number of a key where fewer engines read it than read the key", () => {
    expect(longhands.hyphenateLimitChars.range?.leastBy).toBe("Firefox and WebKit");
    expect(longhands.boxOrdinalGroup.range?.leastBy).toBe("Firefox");

    holdTo(2);

    expect(thrown(() => make({ hyphenateLimitChars: 0 }))).toBe("nothing");
    expect(thrown(() => make({ boxOrdinalGroup: 0 }))).toBe(
      "InvalidValue boxOrdinalGroup: 0 is not taken. Firefox alone reads it, and this build takes what 2 of the 3 engines read: the option engines.",
    );
    expect(thrown(() => make({ boxOrdinalGroup: 1 }))).toBe("nothing");

    holdTo(3);

    expect(thrown(() => make({ hyphenateLimitChars: 0 }))).toBe(
      "InvalidValue hyphenateLimitChars: 0 is not taken. Firefox and WebKit alone read it, and this build takes what 3 of the 3 engines read: the option engines.",
    );
    // A sequence's slot is held as the key is.
    expect(thrown(() => make({ hyphenateLimitChars: Css.seq(0, "auto") }))).toMatch(
      /^InvalidValue hyphenateLimitChars: a sequence of 0, "auto" is not taken\./,
    );
    expect(thrown(() => make({ hyphenateLimitChars: 1 }))).toBe("nothing");
    expect(thrown(() => make({ hyphenateLimitChars: Css.seq(1, "auto") }))).toBe("nothing");

    holdTo(0);

    expect(thrown(() => make({ hyphenateLimitChars: Css.seq(0, "auto") }))).toBe("nothing");
  });

  it("holds a group by its longhands, and a keyword in a list", () => {
    holdTo(3);

    expect(thrown(() => make({ cornerShape: "round" }))).toMatch(
      /^InvalidValue Look\.make: the key "cornerShape" is not taken\. Chromium and WebKit alone read it/,
    );
  });

  // A branch of each family, by the engines that read its form (scripts/engines.json,
  // `inventory`): a pseudo-class, a media feature, a container's state and a scroll state.
  const tall = Cond.mark("baselineTall");

  const branches = {
    "a pseudo-class Chromium alone reads": [Cond.targetCurrent, 1],
    "a pseudo-class every engine reads": [Cond.hover, 3],
    "a pseudo-class WebKit alone reads": [Cond.heading, 1],
    "a heading's levels WebKit alone reads": [Cond.headingLevel(2, 4), 1],
    "an interest Chromium alone reads": [Cond.interestTarget, 1],
    "a media feature WebKit alone reads": [Cond.invertedColors, 1],
    "a media feature Chromium alone reads": [Cond.reducedTransparency, 1],
    "a media value Firefox alone reads": [Cond.videoDynamicRange("high"), 1],
    "a count of segments Chromium alone reads": [Cond.viewportSegments("vertical", 2), 1],
    "a media feature every engine reads": [Cond.minWidth("48rem"), 3],
    "a media value Chromium and Firefox read": [Cond.displayMode("picture-in-picture"), 2],
    "a media value every engine reads of the same feature": [Cond.displayMode("fullscreen"), 3],
    "a scroll state Chromium alone reads": [Cond.stuck(tall), 1],
    "a scroll state at an edge Chromium alone reads": [Cond.scrolled(tall, "block-end"), 1],
    "a container size every engine reads": [Cond.minInlineSize(tall, "20rem"), 3],
  } as const;

  it.each(Object.entries(branches))(
    "holds %s to the baseline, and its negation",
    (_, [cond, readers]) => {
      const branch = (when: string) => () =>
        make({ mark: tall, color: { rest: "#000000", [when]: "#ffffff" } });

      for (const least of [2, 3]) {
        holdTo(least);

        for (const when of [cond, `!${cond}`]) {
          if (readers >= least) expect(thrown(branch(when))).toBe("nothing");
          else
            expect(thrown(branch(when))).toMatch(
              /^InvalidValue .*alone reads? it, and this build takes what [23] of the 3 engines read: the option engines\.$/,
            );
        }
      }

      holdTo(0);

      expect(thrown(branch(cond))).toBe("nothing");
    },
  );

  it("holds the cue Chromium alone reads as current to the baseline, under ::cue", () => {
    const cue = () => make({ "::cue": { color: { rest: "#000000", [Cond.current]: "#ffffff" } } });

    holdTo(2);

    expect(thrown(cue)).toMatch(/^InvalidValue .*Chromium alone reads it, and this build takes /);

    holdTo(0);

    expect(thrown(cue)).toBe("nothing");
  });
});

describe("a function some engines read", () => {
  // The engines of the file, as a sentence names them: `chromium webkit` is Chromium and WebKit.
  const titled = (engines: string): string =>
    engines
      .split(" ")
      .map((engine) => ({ chromium: "Chromium", firefox: "Firefox", webkit: "WebKit" })[engine])
      .join(" and ");

  it("is held to the engines scripts/engines.json says read it, where a constructor writes it", () => {
    const functions: Readonly<Record<string, { readonly reads: string }>> = answers.functions;

    const written = (inventory["function"] ?? []).flatMap(([name, entry]) =>
      "by" in entry ? [name] : [],
    );

    const some = Object.fromEntries(
      written.flatMap((name) => {
        const reads = functions[name]?.reads ?? "";

        // `media()` and `supports()` are read inside `if()` alone, which is held.
        return reads === "" ||
          reads.split(" ").length === 3 ||
          name === "media()" ||
          name === "supports()"
          ? []
          : [[name, titled(reads)]];
      }),
    );

    expect(functionEngines).toEqual(some);
  });
});

describe("a function held by the key it is set on", () => {
  // The texts the engine step tried each function a value carries with, each in every key of its
  // kind, and the kind of the value it makes: a key of another kind takes no such value, so what
  // the step found of the text there holds nothing. A shape is tried in the keys of its grammar
  // alone. Of several texts, a key is held to what the engines read of each.
  type Texts = ReadonlyArray<readonly [text: string, kind: string | undefined]>;

  // A number below 0.5, which rounds to 0 where a key reads a whole number, is tried beside one
  // above: a line of a grid is no line 0. A function that makes a number is held as one in a key
  // of numbers, and by the kind of the calculation it is in elsewhere: `calc(sibling-index() *
  // 7px)` is a length.
  const triedAs: Readonly<Record<keyof typeof keyedEngines, Texts>> = {
    "attr()": [["attr(data-w type(<length-percentage>))", "length"]],
    "attr() of angles": [["attr(data-a type(<angle>))", "angle"]],
    "attr() of colors": [["attr(data-c type(<color>))", "color"]],
    "attr() of numbers": [["attr(data-n type(<number>))", "number"]],
    "attr() of percentages": [["attr(data-p type(<percentage>))", "percentage"]],
    "attr() of times": [["attr(data-t type(<time>))", "time"]],
    "calc()": [["calc(7px + 1px)", "length"]],
    "calc() of angles": [["calc(7deg + 1deg)", "angle"]],
    "calc() of numbers": [
      ["calc(2 + 1)", "number"],
      ["calc(0.2 + 0)", "number"],
    ],
    "calc() of percentages": [["calc(5% + 1%)", "percentage"]],
    "calc() of times": [["calc(1s + 1ms)", "time"]],
    "calc-mix()": [["calc-mix(7px, 9px)", "length"]],
    "calc-mix() of angles": [["calc-mix(7deg, 9deg)", "angle"]],
    "calc-mix() of numbers": [
      ["calc-mix(1, 3)", "number"],
      ["calc-mix(0.2, 0.2)", "number"],
    ],
    "calc-mix() of percentages": [["calc-mix(5%, 7%)", "percentage"]],
    "calc-mix() of times": [["calc-mix(1s, 2s)", "time"]],
    "fit-content()": [["fit-content(7px)", "tracks"]],
    "path()": [['path("M0 0 L7 7")', undefined]],
    "progress()": [
      ["progress(5, 0, 10)", "number"],
      ["progress(1, 0, 10)", "number"],
    ],
    "progress() in lengths": [["calc(progress(5, 0, 10) * 7px)", "length"]],
    "progress() in percentages": [["calc(progress(5, 0, 10) * 5%)", "percentage"]],
    "progress() in angles": [["calc(progress(5, 0, 10) * 7deg)", "angle"]],
    "progress() in times": [["calc(progress(5, 0, 10) * 1s)", "time"]],
    "progress() of lengths": [["progress(5px, 0px, 20px)", "number"]],
    "progress() of percentages": [["progress(5%, 0%, 20%)", "number"]],
    "random()": [["random(7px, 7px)", "length"]],
    "random() of angles": [["random(7deg, 7deg)", "angle"]],
    "random() of numbers": [
      ["random(2, 2)", "number"],
      ["random(0.2, 0.2)", "number"],
    ],
    "random() of percentages": [["random(5%, 5%)", "percentage"]],
    "random() of times": [["random(1s, 1s)", "time"]],
    "random-item()": [["random-item(--x, 7px, 7px)", "length"]],
    "shape()": [["shape(from 0 0, line to 7px 7px, line to 0 7px)", undefined]],
    "shape() with a fill rule": [
      ["shape(evenodd from 0 0, line to 7px 7px, line to 0 7px)", undefined],
    ],
    "sibling-count()": [["sibling-count()", "number"]],
    "sibling-count() in lengths": [["calc(sibling-count() * 7px)", "length"]],
    "sibling-count() in percentages": [["calc(sibling-count() * 5%)", "percentage"]],
    "sibling-count() in angles": [["calc(sibling-count() * 1deg)", "angle"]],
    "sibling-count() in times": [["calc(sibling-count() * 1ms)", "time"]],
    "sibling-index()": [["sibling-index()", "number"]],
    "sibling-index() in lengths": [["calc(sibling-index() * 7px)", "length"]],
    "sibling-index() in percentages": [["calc(sibling-index() * 5%)", "percentage"]],
    "sibling-index() in angles": [["calc(sibling-index() * 1deg)", "angle"]],
    "sibling-index() in times": [["calc(sibling-index() * 1ms)", "time"]],
  };

  const every = ["chromium", "firefox", "webkit"];

  const lower = (engines: string | undefined): ReadonlyArray<string> =>
    engines === undefined
      ? every
      : engines
          .toLowerCase()
          .split(/, | and /)
          .filter((engine) => engine !== "");

  const titled = (engines: ReadonlyArray<string>): string => {
    const names = engines.map(
      (engine) => ({ chromium: "Chromium", firefox: "Firefox", webkit: "WebKit" })[engine] ?? "",
    );

    return names.length < 2
      ? names.join("")
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
  };

  const byProperty = new Map(Object.keys(longhands).map((name) => [kebab(name), name]));

  const functions: Readonly<
    Record<
      string,
      {
        readonly tried: Readonly<Record<string, ReadonlyArray<string>>>;
        readonly takes: Readonly<Record<string, Readonly<Record<string, string>>>>;
      }
    >
  > = answers.functions;

  const engines: Readonly<Record<string, string>> = functionEngines;

  const specs: Readonly<
    Record<
      string,
      {
        readonly engines?: string | undefined;
        readonly kinds: ReadonlyArray<string>;
        readonly range?: { readonly percent?: boolean | undefined } | undefined;
      }
    >
  > = longhands;

  // Each key the step tried a text in whose engines are not those of the function and the key:
  // of several texts, the engines that read each tried there.
  const expected = Object.fromEntries(
    Object.entries(triedAs).map(([held, texts]) => {
      const fn = held.replace(/\(\).*$/, "()");
      const own = lower(engines[fn]);
      const answer = functions[fn];
      const read = new Map<string, ReadonlyArray<string>>();

      for (const [text, kind] of texts) {
        for (const property of answer?.tried[text] ?? []) {
          const name = byProperty.get(property);
          const spec = name === undefined ? undefined : specs[name];

          if (name === undefined || spec === undefined) continue;

          if (kind !== undefined && !takesKind(spec, kind)) continue;

          const engines_ = (answer?.takes[text]?.[property] ?? "").split(" ");

          read.set(
            name,
            (read.get(name) ?? every).filter((engine) => engines_.includes(engine)),
          );
        }
      }

      const keyed = [...read].flatMap(([name, readers]) => {
        const key = lower(specs[name]?.engines);
        const both = readers.filter((engine) => key.includes(engine));

        return both.join(" ") === own.filter((engine) => key.includes(engine)).join(" ")
          ? []
          : [[name, titled(both)] as const];
      });

      return [held, Object.fromEntries(keyed)];
    }),
  );

  it("is tried in every key the step asked of, and held to what each engine read there", () => {
    expect(keyedEngines).toEqual(expected);
  });
});
