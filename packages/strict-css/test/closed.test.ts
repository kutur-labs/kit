// Values a specification's grammar takes and a browser drops, and values a browser reads that
// the table once refused. Each is closed when a style module runs, whatever a cast lets past the
// types; test/messages/errs.ts holds the same programs to their sentences in the types.
import { beforeEach, describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import { stilledGroups } from "../src/internal/emit.ts";
import { kebab } from "../src/internal/table.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as Token from "../src/Token.ts";
import { size } from "./animated.ts";
import { fresh } from "./fresh.ts";
import { said, thrown } from "./thrown.ts";
import { maskOf, untyped } from "./untyped.ts";

const make = untyped(Look.make);

// What a look of one key draws, or the sentence it was refused with.
const drawn = (name: string, value: Css.Item | Readonly<Record<string, string>>): string => {
  let css = "";

  const refusal = said(() => {
    css = Sheet.css(name.startsWith("mask") ? maskOf(name, value) : make({ [name]: value }));
  });

  // The rule of the look's own class, less the layer and the class around it, and the rule that
  // stops every group of a view transition, which a stylesheet that names a snapshot holds.
  return refusal === "nothing"
    ? css
        .replace(stilledGroups, "")
        .replace(/^@layer sc\{\.\w+\{/, "")
        .replace(/\}\}$/, "")
    : refusal;
};

beforeEach(fresh);

describe("a length that is no percentage", () => {
  it.each([
    "borderSpacing",
    "columnWidth",
    "columnRuleWidth",
    "rowRuleWidth",
    "borderImageOutset",
    "overflowClipMargin",
    "containIntrinsicBlockSize",
    "containIntrinsicInlineSize",
    "borderBlockStartWidth",
    "scrollMarginBlockEnd",
  ])("%s refuses a percentage, and takes the length", (key) => {
    expect(drawn(key, "5%")).toBe(
      `${key}: "5%" is not taken. It takes a length that is no percentage${key === "scrollMarginBlockEnd" ? "" : ", 0 or more"}.`,
    );
    expect(drawn(key, "5px")).toMatch(/:5px$/);
  });

  it("takes a percentage where the engines read one", () => {
    expect(drawn("inlineSize", "5%")).toBe("inline-size:5%");
    expect(drawn("translate", "5%")).toBe("translate:5%");
  });
});

describe("a value below 0", () => {
  it.each(["maskSize", "strokeDasharray", "paddingBlockStart", "rowGap"])(
    "%s refuses a length below 0",
    (key) => {
      expect(drawn(key, "-5px")).toMatch(
        new RegExp(`^${key}: "-5px" is not taken\\. It takes .*0 or more\\.$`),
      );
    },
  );

  it("is refused of a pair's lengths and of a list's", () => {
    expect(drawn("maskSize", Css.xy("10px", "-5px"))).toBe(
      'maskSize: "-5px" is not taken. It takes 0 or more.',
    );
    expect(drawn("strokeDasharray", Css.list("4px", "-5px"))).toBe(
      'strokeDasharray: "-5px" is not taken. It takes 0 or more.',
    );
  });

  it("is refused of a percentage where the key's least is 0", () => {
    expect(drawn("fontStretch", "-5%")).toBe(
      'fontStretch: "-5%" is not taken. It takes 0 or more.',
    );
    expect(drawn("fontStretch", "75%")).toBe("font-stretch:75%");
  });

  // A negative delay of an animation is read by the engines, and refused by Motion.animate: it
  // starts the run between two stops (test/access.test.ts).
  it("is taken where the engines read one: a margin, an inset", () => {
    expect(drawn("marginBlockStart", "-5px")).toBe("margin-block-start:-5px");
    expect(drawn("insetInlineStart", "-5px")).toBe("inset-inline-start:-5px");
  });

  it("is refused of a duration, alone and in a list of animations", () => {
    const fade = Motion.keyframes({ from: { opacity: 0 } });

    const animate = untyped(Motion.animate);

    expect(said(() => Motion.animations(animate(fade, { duration: "-1s" })))).toBe(
      'Motion.animate: duration: "-1s" is not taken. It takes 0 or more.',
    );
    expect(
      said(() =>
        Motion.animations(
          Motion.animate(fade, { duration: "1s" }),
          animate(fade, { duration: "-2s" }),
        ),
      ),
    ).toBe('Motion.animate: duration: "-2s" is not taken. It takes 0 or more.');
  });
});

describe("a keyword and a kind the engines do not read", () => {
  it("refuses a line's width as a keyword for strokeWidth", () => {
    expect(drawn("strokeWidth", "thin")).toContain("no browser reads it");
    expect(drawn("strokeWidth", "2px")).toBe("stroke-width:2px");
  });

  it("refuses a string for d and for textAlign, and takes a path for d", () => {
    expect(drawn("d", untyped(Css.str)("M0 0 L10 10 Z"))).toBe(
      'd: a string is not taken. It takes a path, "none".',
    );
    expect(drawn("textAlign", Css.str("."))).toBe(
      'textAlign: a string is not taken. It takes "start", "end", "center", "justify", "match-parent", "-moz-center", "-webkit-center", "-webkit-match-parent".',
    );
    expect(drawn("d", Css.path("M0 0L10 10Z"))).toBe('d:path("M0 0L10 10Z")');
  });

  it("takes a path where the engines read one, and no other shape for d", () => {
    expect(drawn("d", Css.circle("10px"))).toBe('d: a clip is not taken. It takes a path, "none".');
    expect(drawn("clipPath", Css.path("M0 0L10 10Z"))).toBe('clip-path:path("M0 0L10 10Z")');
    expect(drawn("offsetPath", Css.path("M0 0L10 10Z"))).toBe('offset-path:path("M0 0L10 10Z")');
  });
});

describe("the constructors refuse what a browser drops", () => {
  it("an area that is no rectangle", () => {
    expect(said(() => untyped(Css.areas)(["a", "b"], ["b", "a"]))).toBe(
      'Css.areas: the area "a" is not taken. The cells of an area are one rectangle.',
    );
    expect(said(() => untyped(Css.areas)(["a", "a", "b"], ["a", ".", "b"]))).toBe(
      'Css.areas: the area "a" is not taken. The cells of an area are one rectangle.',
    );
    expect(drawn("gridTemplateAreas", Css.areas(["a", "a", "b"], ["a", "a", "."]))).toBe(
      'grid-template-areas:"a a b" "a a ."',
    );
  });

  it("a line named span", () => {
    expect(said(() => untyped(Css.lines)("span"))).toBe(
      'Css.lines: "span" is not taken. It takes the names of lines, and span is a keyword of a grid\'s lines.',
    );
    expect(said(() => untyped(Css.lines)("auto"))).toContain("and no keyword of CSS");
    expect(said(() => untyped(Css.lines)())).toBe(
      "Css.lines: no name is not taken. It takes a name or more.",
    );
  });

  it("a numeric or an alphabetic system of one symbol", () => {
    expect(said(() => untyped(Css.symbols)("numeric", "*"))).toBe(
      "Css.symbols: one symbol is not taken. A numeric system takes two symbols or more.",
    );
    expect(said(() => untyped(Css.symbols)("alphabetic", "a"))).toBe(
      "Css.symbols: one symbol is not taken. A alphabetic system takes two symbols or more.",
    );
    expect(drawn("listStyleType", Css.symbols("numeric", "0", "1"))).toBe(
      'list-style-type:symbols(numeric "0" "1")',
    );
    expect(drawn("listStyleType", Css.symbols("cyclic", "*"))).toBe(
      'list-style-type:symbols(cyclic "*")',
    );
  });

  it("images faded by more than the whole", () => {
    expect(
      said(() => untyped(Css.crossFade)([Css.url("/a.png"), "80%"], [Css.url("/b.png"), "80%"])),
    ).toBe("Css.crossFade: shares of 160% is not taken. The shares come to 100% or less.");
    expect(
      drawn("maskImage", Css.crossFade([Css.url("/a.png"), "80%"], [Css.url("/b.png"), "20%"])),
    ).toBe('mask-image:cross-fade(url("/a.png") 80%,url("/b.png") 20%)');
  });

  it("a color of four channels", () => {
    expect(said(() => untyped(Css.inSpace)("srgb", [1, 0.5, 0, 1]))).toBe(
      "Css.inSpace: 4 channels is not taken. It takes three channels, and the alpha after them.",
    );
    expect(drawn("color", Css.inSpace("srgb", [1, 0.5, 0], Css.plus(0.2, 0.3)))).toBe(
      "color:color(srgb 1 .5 0/calc(.2 + .3))",
    );
    expect(drawn("color", Css.inSpace("srgb", [1, 0.5, 0], 0.5))).toBe(
      "color:color(srgb 1 .5 0/.5)",
    );
  });

  it("a chroma below 0", () => {
    expect(said(() => untyped(Css.lch)(50, -5, 20))).toBe(
      "Css.lch: -5 is not taken. It takes 0 or more.",
    );
  });

  it("an address is quoted, with what would end the string escaped", () => {
    expect(drawn("maskImage", Css.url("/a b.png"))).toBe('mask-image:url("/a b.png")');
    expect(drawn("maskImage", Css.url('/a").png'))).toBe('mask-image:url("/a\\22 ).png")');
  });
});

describe("an anchor", () => {
  it("has its sides read by the insets alone", () => {
    expect(drawn("inlineSize", Css.anchor("end"))).toBe(
      "inlineSize: a side of an anchor is not taken. Css.anchor is read by the insets: insetBlockStart, insetInlineEnd.",
    );
    expect(drawn("marginBlockStart", Css.plus(Css.anchor("end"), "4px"))).toContain(
      "a side of an anchor is not taken",
    );
    expect(drawn("insetBlockStart", Css.anchor("end"))).toBe("inset-block-start:anchor(end)");
  });

  it("has a flow-relative side read on either axis, inside a calculation too", () => {
    expect(drawn("insetInlineStart", Css.plus(Css.anchor("end"), "4px"))).toBe(
      "inset-inline-start:calc(anchor(end) + 4px)",
    );
    expect(drawn("insetBlock", Css.anchor("start"))).toBe("inset-block:anchor(start)");
  });

  // A side of the anchor's own box is the inset's own axis: `anchor(start)` in
  // `insetBlockStart` is the anchor's top in a horizontal writing mode, as the key is `top`.
  it.each([
    [() => untyped(Css.anchor)("top"), "Css.anchor", "top", "start"],
    [() => untyped(Css.anchor)("left"), "Css.anchor", "left", "start"],
    [() => untyped(Css.anchor)("bottom"), "Css.anchor", "bottom", "end"],
    [() => untyped(Css.anchor)("right"), "Css.anchor", "right", "end"],
    [() => untyped(Css.anchorSize)("width"), "Css.anchorSize", "width", "inline"],
    [() => untyped(Css.anchorSize)("height"), "Css.anchorSize", "height", "block"],
  ])("refuses a physical side or size, %#", (made, where, given, flow) => {
    expect(said(made)).toBe(
      `${where}: "${given}" is not taken. It is physical: write "${flow}", which follows the flow, as an inset does.`,
    );
  });

  it("has its sizes read by the insets, the sizes and the margins", () => {
    expect(drawn("fontSize", Css.anchorSize("inline"))).toBe(
      "fontSize: a size of an anchor is not taken. Css.anchorSize is read by the insets, the sizes and the margins.",
    );
    expect(drawn("inlineSize", Css.anchorSize("inline"))).toBe("inline-size:anchor-size(inline)");
    expect(drawn("marginInlineStart", Css.anchorSize("self-block"))).toBe(
      "margin-inline-start:anchor-size(self-block)",
    );
  });
});

describe("a pseudo-element", () => {
  it.each([
    ["::marker", "inlineSize", "1px"],
    ["::selection", "fontWeight", 700],
    ["::cue", "inlineSize", "1px"],
    ["::target-text", "paddingBlock", "1px"],
    // A key that changes a plain element's style, and no engine applies to the pseudo-element.
    ...["::selection", "::target-text", "::spelling-error", "::grammar-error"].flatMap((pseudo) => [
      [pseudo, "flexShrink", 2],
      [pseudo, "lineClamp", 2],
      [pseudo, "boxOrdinalGroup", 2],
      [pseudo, "fontSmoothing", "antialiased"],
      [pseudo, "flexLineCount", 2],
    ]),
    ...["::marker", "::cue"].flatMap((pseudo) => [
      [pseudo, "flexShrink", 2],
      [pseudo, "lineClamp", 2],
      [pseudo, "boxOrdinalGroup", 2],
      [pseudo, "flexLineCount", 2],
      [pseudo, "strokeWidth", "2px"],
    ]),
    ["::first-line", "flexLineCount", 2],
    ["::first-letter", "flexLineCount", 2],
    // Keys whose kinds or keywords change no plain element, measured with a value an engine
    // reads that is not the initial one (scripts/engine-values.ts, `measuredWith`).
    ...["::selection", "::target-text", "::spelling-error", "::grammar-error"].flatMap((pseudo) => [
      [pseudo, "scrollbarColor", "auto"],
      [pseudo, "objectViewBox", "none"],
      [pseudo, "boxReflect", "none"],
      [pseudo, "rtlOrdering", "logical"],
    ]),
    ["::marker", "objectViewBox", "none"],
    ["::marker", "linkParameters", "none"],
  ])("%s refuses %s, which no engine applies to it", (pseudo, key, value) => {
    expect(said(() => make({ [pseudo]: { [key]: value } }))).toMatch(
      new RegExp(
        `^Look\\.make: ${pseudo}: the key "${key}" is not taken\\. No browser applies it to ${pseudo}: Chromium [\\d.]+, Firefox [\\d.]+ and WebKit [\\d.]+ were asked what a declaration of it changes there\\.$`,
      ),
    );
  });

  // Round 2: WebKit computes on a line's pseudo-elements every value it is given, and draws few:
  // the engine step draws a key that some engines compute there and others do not, and takes
  // it where it changes the picture.
  it.each([
    ["::first-line", "paddingInlineStart", "40px"],
    ["::first-line", "borderBlockEndWidth", "6px"],
    ["::first-line", "inlineSize", "10px"],
    ["::first-line", "float", "inline-end"],
    ["::first-line", "position", "absolute"],
    ["::first-line", "mixBlendMode", "difference"],
    ["::first-letter", "textAlign", "end"],
  ])("%s refuses %s, which WebKit computes there and no engine draws", (pseudo, key, value) => {
    expect(said(() => make({ [pseudo]: { [key]: value } }))).toMatch(
      new RegExp(`^Look\\.make: ${pseudo}: the key "${key}" is not taken\\. No browser applies it`),
    );
  });

  // Round 3: a key that changes no picture of the paragraph itself either is one the step's page
  // cannot show, and keeps what the engines compute: WebKit computes a line's box decoration,
  // which a block paragraph has no fragments to show.
  it("takes on ::first-line a key its setup cannot show, by the engines that compute it", () => {
    expect(said(() => make({ "::first-line": { boxDecorationBreak: "clone" } }))).toBe("nothing");
  });

  it("takes the properties CSS applies to it", () => {
    const look = Look.make({
      "::marker": { color: "#102030", fontWeight: 700, content: Css.str("-") },
      "::selection": Look.merge(
        Surface.decor({ fill: "#102030" }),
        Look.make({ textDecorationLine: "underline" }),
      ),
      "::first-line": { fontVariantCaps: "small-caps", letterSpacing: "1px" },
      "::first-letter": { paddingInline: "2px", float: "inline-start", fontSize: size("32px") },
      "::placeholder": { color: "#808080", opacity: 0.5 },
      "::backdrop": Look.merge(
        Surface.decor({ fill: "#000000" }),
        Look.make({ backdropFilter: Css.filter({ blur: "2px" }) }),
      ),
      "::before": { display: "block", inlineSize: "1px" },
    });

    expect(Sheet.css(look)).toContain("::first-letter{padding-inline:2px}");
    expect(Sheet.css(look)).toContain("::backdrop{background-color:#000}");
  });
});

describe("states of which an element has one at most", () => {
  it.each([
    [Cond.valid, Cond.invalid],
    [Cond.userValid, Cond.userInvalid],
    [Cond.valid, Cond.userInvalid],
    [Cond.enabled, Cond.disabled],
    [Cond.inRange, Cond.outOfRange],
    [Cond.coarse, Cond.fine],
    [Cond.moreContrast, Cond.lessContrast],
  ])("%s and %s are no conjunction, and are two branches of one field", (a, b) => {
    expect(said(() => make({ color: { rest: "#000000", [`${a}&${b}`]: "#ffffff" } }))).toBe(
      `Look.make: color never draws: the branch "${a}&${b}" holds for no element: it has two states of which an element has one at most, or is at least one size and under a smaller one.`,
    );
    expect(said(() => make({ color: { rest: "#000000", [a]: "#111111", [b]: "#222222" } }))).toBe(
      "nothing",
    );
  });

  it("takes a branch of what a state implies under it: an only child is a first child", () => {
    expect(
      said(() =>
        make({ color: { rest: "#000000", [Cond.first]: "#111111", [Cond.onlyChild]: "#222222" } }),
      ),
    ).toBe("nothing");
  });
});

describe("a visited link", () => {
  // S14: a browser draws only an opaque color on a visited link; the check reads the text's.
  it("draws the text's color, and refuses a rule between columns and an emphasis mark", () => {
    expect(drawn("color", { rest: "#000000", [Cond.visited]: "#ffffff" })).toContain(
      ":where(:visited){color:#fff",
    );

    for (const key of ["columnRuleColor", "textEmphasisColor"]) {
      expect(drawn(key, { rest: "#000000", [Cond.visited]: "#ffffff" })).toBe(
        `Look.make: ${key}: the branch ":visited" is not taken. A browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited.`,
      );
    }
  });
});

describe("forms a look could not write", () => {
  it("the parts of a keyword in any order", () => {
    expect(drawn("paintOrder", "stroke fill")).toBe("paint-order:stroke fill");
    expect(drawn("paintOrder", "markers stroke")).toBe("paint-order:markers stroke");
    expect(drawn("paintOrder", "markers stroke fill")).toBe("paint-order:markers stroke fill");
    expect(drawn("paintOrder", "stroke stroke")).toContain("is not taken");
  });

  it("keywords the engines read and the data lacks", () => {
    expect(drawn("viewTransitionName", "match-element")).toBe("view-transition-name:match-element");
    // The keywords of an engine's own and the prefixed keywords of a standard property, which
    // discovery asks by hand (scripts/by-hand.ts, `engineWords`).
    expect(drawn("textAlign", "-webkit-center")).toBe("text-align:-webkit-center");
    expect(drawn("display", "-webkit-inline-box")).toBe("display:-webkit-inline-box");
    expect(drawn("rtlOrdering", "visual")).toBe("-webkit-rtl-ordering:visual");
    expect(drawn("userModify", "read-write-plaintext-only")).toBe(
      "-webkit-user-modify:read-write-plaintext-only",
    );
    expect(drawn("overflowClipMargin", "padding-box")).toBe("overflow-clip-margin:padding-box");
    expect(drawn("fontSmoothing", "subpixel-antialiased")).toBe(
      "-webkit-font-smoothing:subpixel-antialiased",
    );
    expect(drawn("willChange", "scroll-position")).toBe("will-change:scroll-position");
    expect(drawn("willChange", "contents")).toBe("will-change:contents");
  });

  // Chromium and WebKit read `vertical-align` as a property of its own, and Firefox as a
  // shorthand of the three baseline properties: `first` is read under it by Firefox alone.
  it("the source of a baseline, by its own key", () => {
    expect(drawn("baselineSource", "first")).toBe("baseline-source:first");
    expect(drawn("verticalAlign", "first")).toBe(
      'verticalAlign: "first" is not taken. It takes a length, "baseline", "top", "middle", "bottom", "text-top", "text-bottom", "sub", "super".',
    );
  });

  // S11: engines differ on a grey's hue in a polar space, which the check of contrast reads.
  it("a rectangular color space for a mix, and no polar one", () => {
    expect(drawn("color", Css.mix("#ff0000", 30, "#0000ff", "srgb-linear"))).toBe(
      "color:color-mix(in srgb-linear,#f00 30%,#00f)",
    );
    expect(drawn("color", Css.mix("#ff0000", 30, "#0000ff", "xyz"))).toBe(
      "color:color-mix(in xyz,#f00 30%,#00f)",
    );

    for (const polar of ["oklch", "hsl", "hwb", "lch", "hsl longer hue"]) {
      expect(said(() => untyped(Css.mix)("#ff0000", 30, "#0000ff", polar))).toBe(
        `Css.mix: ${JSON.stringify(polar)} is not taken. Mix in a rectangular space (oklab, srgb, srgb-linear, lab, xyz): engines differ on a grey's hue in a polar one.`,
      );
    }

    expect(said(() => untyped(Css.mix)("#ff0000", 30, "#0000ff", "cmyk"))).toContain(
      '"cmyk" is not taken',
    );
    expect(said(() => untyped(Css.mix)("#ff0000", 30, "#0000ff", "srgb longer hue"))).toContain(
      "is not taken",
    );
  });

  it("a gradient to a corner, in a color space, with two places of a stop", () => {
    expect(drawn("maskImage", Css.linearGradient("top left", "#000000", "#ffffff"))).toBe(
      "mask-image:linear-gradient(to top left,#000,#fff)",
    );
    expect(
      drawn(
        "maskImage",
        Css.linearGradient({ to: "right", in: "oklch" }, ["#000000", "10%", "30%"], "#ffffff"),
      ),
    ).toBe("mask-image:linear-gradient(to right in oklch,#000 10% 30%,#fff)");
    expect(
      drawn(
        "maskImage",
        Css.repeatingLinearGradient({ to: "45deg", in: "oklch longer hue" }, "#000000", "#ffffff"),
      ),
    ).toBe("mask-image:repeating-linear-gradient(45deg in oklch longer hue,#000,#fff)");
    expect(drawn("maskImage", Css.radialGradientWith({ in: "oklab" }, "#000000", "#ffffff"))).toBe(
      "mask-image:radial-gradient(in oklab,#000,#fff)",
    );
    expect(
      drawn(
        "maskImage",
        Css.radialGradientWith(
          { figure: "circle", at: "center", in: "oklab" },
          "#000000",
          "#ffffff",
        ),
      ),
    ).toBe("mask-image:radial-gradient(circle at center in oklab,#000,#fff)");
    expect(
      drawn("maskImage", Css.conicGradient({ from: "90deg", in: "hsl" }, "#000000", "#ffffff")),
    ).toBe("mask-image:conic-gradient(from 90deg in hsl,#000,#fff)");
    expect(
      said(() => untyped(Css.linearGradient)("right", ["#000000", "1%", "2%", "3%"], "#ffffff")),
    ).toBe(
      "Css.linearGradient: a stop of 3 places is not taken. A stop is a color, with one place or two after it.",
    );
  });

  it("the functions of an angle, powers and rounding toward a side", () => {
    expect(drawn("flexGrow", Css.sin("30deg"))).toBe("flex-grow:sin(30deg)");
    expect(drawn("flexGrow", Css.cos(1))).toBe("flex-grow:cos(1)");
    expect(drawn("scale", Css.tan("45deg"))).toBe("scale:tan(45deg)");
    expect(drawn("rotate", Css.asin(0.5))).toBe("rotate:asin(.5)");
    expect(drawn("rotate", Css.acos(0.5))).toBe("rotate:acos(.5)");
    expect(drawn("rotate", Css.atan(1))).toBe("rotate:atan(1)");
    expect(drawn("rotate", Css.atan2("1px", "2px"))).toBe("rotate:atan2(1px,2px)");
    expect(drawn("flexGrow", Css.pow(0.5, 2))).toBe("flex-grow:pow(.5,2)");
    expect(drawn("flexGrow", Css.sqrt(0.25))).toBe("flex-grow:sqrt(.25)");
    expect(drawn("flexGrow", Css.log(8, 2))).toBe("flex-grow:log(8,2)");
    expect(drawn("flexGrow", Css.exp(0))).toBe("flex-grow:exp(0)");
    expect(drawn("zIndex", Css.sign("-4px"))).toBe("z-index:sign(-4px)");
    expect(drawn("inlineSize", Css.hypot("3px", "4px"))).toBe("inline-size:hypot(3px,4px)");
    expect(drawn("inlineSize", Css.round("13px", "5px", "up"))).toBe(
      "inline-size:round(up,13px,5px)",
    );
    expect(drawn("inlineSize", Css.round("13px", "5px", "to-zero"))).toBe(
      "inline-size:round(to-zero,13px,5px)",
    );
    expect(drawn("inlineSize", Css.round("13px", "5px"))).toBe("inline-size:round(13px,5px)");
    expect(said(() => untyped(Css.round)("13px", "5px", "sideways"))).toContain("is not taken");
    expect(said(() => untyped(Css.sin)("1px"))).toContain("is not taken");
    expect(said(() => untyped(Css.asin)("30deg"))).toContain("is not taken");
  });

  it("what an on-screen keyboard and a title bar leave of the page", () => {
    expect(drawn("paddingBlockEnd", Css.env("keyboard-inset-height"))).toBe(
      "padding-block-end:env(keyboard-inset-height,0px)",
    );
    expect(drawn("inlineSize", Css.env("titlebar-area-width", "100%"))).toBe(
      "inline-size:env(titlebar-area-width,100%)",
    );
  });

  it("a token among the properties of a transition, named and not read", () => {
    const spin = Token.vars("spin", { angle: "0deg" });
    const look = Motion.transitions(Motion.move(Css.props("opacity", spin.angle), "0s"));

    expect(Sheet.css(look)).toMatch(/\{transition-property:opacity,--[\w-]+\}/);
    expect(Sheet.css(look)).not.toContain("transition-property:opacity,var(");
    expect(said(() => untyped(Css.props)("--angle"))).toContain('"--angle" is not taken');
    expect(said(() => untyped(Css.props)(Css.str("a")))).toBe(
      "Css.props: a string is not taken. It takes the keys a look sets, and a token made by Token.vars.",
    );
  });

  it("how far the origin of a transform is from the element's plane", () => {
    expect(drawn("transformOrigin", Css.seq("top left", "4px"))).toBe(
      "transform-origin:top left 4px",
    );
    expect(drawn("transformOrigin", Css.seq(Css.xy("10%", "20%"), "4px"))).toBe(
      "transform-origin:10% 20% 4px",
    );
    expect(drawn("transformOrigin", Css.seq("top left", "4%"))).toContain("is not taken");
  });
});

describe("a number the types and the run read alike", () => {
  it.each(["1.vmin", "1e3pt", "+1cqw", "0x10mm", ".5svw", "1 q", "1.dppx"])(
    "%s is no text of a length",
    (text) => {
      expect(drawn("inlineSize", text)).toContain(`"${text}" is not taken`);
    },
  );

  it("takes each of the newer units printed as JavaScript prints a number", () => {
    expect(drawn("inlineSize", "1.5vmin")).toBe("inline-size:1.5vmin");
    expect(drawn("inlineSize", "0.5svw")).toBe("inline-size:.5svw");
    expect(drawn("inlineSize", "2cqmax")).toBe("inline-size:2cqmax");
    expect(drawn("rotate", "1.5rad")).toBe("rotate:1.5rad");
  });
});

describe("a merge of looks spread from a tuple", () => {
  it("is the merge of the looks written out, and is refused for a key two of them set", () => {
    const looks = [Look.make({ color: "#102030" }), Look.make({ opacity: 0.5 })] as const;
    const clash = [Look.make({ color: "#102030" }), Look.make({ color: "#405060" })] as const;

    expect(Sheet.css(Look.merge(...looks))).toBe(
      Sheet.css(Look.merge(Look.make({ color: "#102030" }), Look.make({ opacity: 0.5 }))),
    );
    expect(said(() => untyped(Look.merge)(...clash))).toContain("color");
  });
});

describe("the keywords every property takes", () => {
  it.each(["inherit", "initial", "unset", "revert", "revert-layer"])(
    "%s is taken by a key of keywords, of a length and of a list",
    (word) => {
      expect(drawn("display", word)).toBe(`display:${word}`);
      expect(drawn("inlineSize", word)).toBe(`inline-size:${word}`);
      expect(drawn("willChange", word)).toBe(`will-change:${word}`);
    },
  );

  it("are taken by the types of every key: this look compiles", () => {
    expect(
      Sheet.css(
        Look.make({ caretColor: "revert-layer", paddingInline: "revert-layer", zIndex: "unset" }),
      ),
    ).toContain("caret-color:revert-layer");
  });
});

describe("a length in its place in a sequence", () => {
  it("is no percentage where the grammar has a length there", () => {
    expect(drawn("borderImageOutset", untyped(Css.seq)("5%", "1px"))).toContain("is not taken");
    expect(drawn("borderImageOutset", Css.seq("5px", "1px"))).toBe("border-image-outset:5px 1px");
    expect(drawn("borderImageOutset", Css.seq(2, "1px"))).toBe("border-image-outset:2 1px");
  });
});

describe("the radius of every corner", () => {
  it("is one length, or a length across and a length down", () => {
    expect(drawn("borderStartStartRadius", Css.seq("4px", "8px"))).toBe(
      "border-start-start-radius:4px 8px",
    );
    expect(drawn("borderRadius", "4px")).toBe("border-radius:4px");

    // The shorthand reads two lengths as two pairs of corners, so the longhands are written.
    const css = Sheet.css(make({ borderRadius: Css.seq("4px", "8px") }));

    expect(css).not.toContain("border-radius:");
    expect(css.match(/border-(?:start|end)-(?:start|end)-radius:4px 8px/g)).toHaveLength(4);
  });
});

describe("a color by its name", () => {
  it("is one of the 148 CSS names, made by Css.named, and no other word", () => {
    expect(drawn("color", Css.named("rebeccapurple"))).toBe("color:rebeccapurple");
    expect(drawn("color", Css.mix(Css.named("red"), 50, Css.named("blue")))).toBe(
      "color:color-mix(in oklab,red 50%,blue)",
    );
    expect(said(() => untyped(Css.named)("redd"))).toBe(
      'Css.named: "redd" is not taken. It takes one of the 148 colors CSS names: rebeccapurple, tomato, navy.',
    );
    expect(said(() => untyped(Css.named)("Red"))).toContain('"Red" is not taken');
    expect(drawn("color", "red")).toContain('"red" is not taken');
  });
});

// A keyword spelt with a physical side or axis is refused where the key takes the flow-relative
// one and every engine that reads the first reads it (scripts/by-hand.ts `physicalWords`), as
// `overflowX` is refused for `overflowInline`.
describe("a physical keyword", () => {
  it.each([
    ["scrollSnapType", "x mandatory", "inline mandatory"],
    ["scrollTimelineAxis", "y", "block"],
    ["resize", "horizontal", "inline"],
    ["boxOrient", "vertical", "block-axis"],
    ["float", "left", "inline-start"],
    ["clear", "right", "inline-end"],
    ["textAlign", "left", "start"],
    ["textAlign", "-webkit-left", "start"],
    ["textAlign", "-moz-right", "end"],
    ["textAlignLast", "right", "end"],
    ["justifyContent", "safe left", "safe start"],
    ["positionArea", "span-x-start", "span-inline-start"],
    ["positionTryFallbacks", "flip-x", "flip-inline"],
    ["positionTryOrder", "most-width", "most-inline-size"],
    ["positionTryOrder", "most-height", "most-block-size"],
  ])("refuses %s: %s, and names %s", (key, physical, flow) => {
    expect(drawn(key, physical)).toBe(
      `${key}: "${physical}" is not taken. It is a physical keyword: write "${flow}", which means the same in a horizontal writing mode from left to right and follows the flow in every other.`,
    );
    expect(drawn(key, flow)).toBe(
      `${key === "boxOrient" ? "-webkit-box-orient" : kebab(key)}:${flow}`,
    );
  });

  // Firefox reads no `verso`, and `legacy` has no flow-relative side: each stays as it is.
  it("takes one whose flow-relative keyword an engine does not read, or the key does not take", () => {
    expect(drawn("breakAfter", "left")).toBe("break-after:left");
    expect(drawn("justifyItems", "legacy left")).toBe("justify-items:legacy left");
  });

  it("refuses the x and y axes of a timeline, and names the flow-relative one", () => {
    const sentence = (where: string, axis: string, flow: string) =>
      `InvalidValue ${where}: "${axis}" is not taken. It is a physical keyword: write "${flow}", which means the same in a horizontal writing mode from left to right and follows the flow in every other.`;

    expect(thrown(() => untyped(Css.scroll)("nearest", "x"))).toBe(
      sentence("Css.scroll", "x", "inline"),
    );
    expect(thrown(() => untyped(Css.view)("y"))).toBe(sentence("Css.view", "y", "block"));

    const timed = (timeline: Css.Value<"timeline", never>) =>
      Sheet.css(
        Motion.animations(
          Motion.animate(Motion.keyframes({ from: { opacity: 0 } }), { duration: "1s", timeline }),
        ),
      );

    expect(timed(Css.scroll("root", "inline"))).toContain("animation-timeline:scroll(root inline)");
    expect(timed(Css.view("inline"))).toContain("animation-timeline:view(inline)");
  });

  it("takes a sequence of flow-relative sides alone", () => {
    expect(drawn("positionArea", Css.seq("start", "end"))).toBe("position-area:start end");
    expect(
      said(() => Sheet.css(make({ positionArea: untyped(Css.seq)("left", "top") }))),
    ).toContain("positionArea:");
  });
});
