import * as Cond from "../../src/Cond.ts";
// The options of the at-rule modules in the types: each form an engine keeps compiles, and each
// the run refuses is a `@ts-expect-error`, of which an unused one is an error.
// test/rules-engines.test.ts holds the same forms to the run and to scripts/engines.json.
import * as CounterStyle from "../../src/CounterStyle.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as FontFace from "../../src/FontFace.ts";
import * as FontFeatures from "../../src/FontFeatures.ts";
import * as FontPalette from "../../src/FontPalette.ts";
import * as Look from "../../src/Look.ts";
import * as Page from "../../src/Page.ts";
import * as PositionTry from "../../src/PositionTry.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";

const sources = [FontFace.local("Inter")] as const;

// --- FontFace ---------------------------------------------------------------------------------

FontFace.make({
  sources: [FontFace.source(Css.url("/a.woff2"), { format: "woff2", tech: ["variations"] })],
  weight: [900, 100],
  style: ["10deg", "-10deg"],
  stretch: ["125%", "75%"],
  unicodeRange: ["u+26", "U+10????", "U+0-10FFFF", "U+0000-00FF"],
  sizeAdjust: "0%",
  ascentOverride: "normal",
  descentOverride: "90%",
  lineGapOverride: "normal",
  featureSettings: Css.list(Css.feature("liga", 0), Css.feature("ss01")),
  variationSettings: Css.axis("wght", 625),
  languageOverride: Css.str("TRK"),
});

FontFace.make({ sources, weight: "bold", style: "oblique", stretch: "condensed" });

FontFace.make({ sources, weight: ["bold", 900], style: Css.oblique("90deg") });

FontFace.make({ sources, weight: "auto", style: "auto", stretch: "auto" });

FontFace.make({ sources, weight: 400.5 });

// @ts-expect-error -- F1 a weight is from 1 to 1000
FontFace.make({ sources, weight: 0 });

// @ts-expect-error -- F2 and at each end of a range
FontFace.make({ sources, weight: [100, 1001] });

// @ts-expect-error -- F3 a weight is written with no exponent
FontFace.make({ sources, weight: 1e-7 });

// @ts-expect-error -- F4 a slant is from -90deg to 90deg
FontFace.make({ sources, style: ["0deg", "91deg"] });

// @ts-expect-error -- F5 a slant is an angle in degrees
FontFace.make({ sources, style: [0, 20] });

// @ts-expect-error -- F6 a width is 0% or more
FontFace.make({ sources, stretch: "-10%" });

// @ts-expect-error -- F7 a percentage is its number as JavaScript prints it
FontFace.make({ sources, sizeAdjust: "1e3%" });

// @ts-expect-error -- F8 and is a number
FontFace.make({ sources, sizeAdjust: "NaN%" });

// @ts-expect-error -- F9 size-adjust has no normal
FontFace.make({ sources, sizeAdjust: "normal" });

// @ts-expect-error -- F10 past the last character
FontFace.make({ sources, unicodeRange: ["U+110000"] });

// @ts-expect-error -- F11 a range falls
FontFace.make({ sources, unicodeRange: ["U+00FF-0000"] });

// @ts-expect-error -- F12 six question marks end past the last character
FontFace.make({ sources, unicodeRange: ["U+??????"] });

// @ts-expect-error -- F13 a range ends past the last character
FontFace.make({ sources, unicodeRange: ["U+0-FFFFFF"] });

// @ts-expect-error -- F14 no wildcard in a range
FontFace.make({ sources, unicodeRange: ["U+4?-5F"] });

// @ts-expect-error -- F15 seven digits
FontFace.make({ sources, unicodeRange: ["U+1234567"] });

// @ts-expect-error -- F16 a display no engine reads
FontFace.make({ sources, display: "none" });

// @ts-expect-error -- F17 no format of the specification
FontFace.source(Css.url("/a.ttf"), { format: "ttf" });

// @ts-expect-error -- F18 an option a face does not have
FontFace.make({ sources, fontWeight: 400 });

FontFace.family(
  FontFace.make({ sources, weight: 400 }),
  FontFace.make({ sources, weight: 700 }),
  FontFace.make({ sources, weight: 400, style: "italic" }),
);

FontFace.family(
  // @ts-expect-error -- F19 two faces that say the same of the family
  FontFace.make({ sources, weight: 400 }),
  FontFace.make({ sources, weight: 400 }),
);

// --- CounterStyle -----------------------------------------------------------------------------

CounterStyle.make({
  system: "cyclic",
  symbols: [""],
  range: [
    ["infinite", -2],
    [7, "infinite"],
  ],
  pad: [0, "0"],
  speakAs: Css.ident("decimal"),
});

CounterStyle.make({ system: "fixed", first: -2, symbols: ["a"], range: "auto" });

CounterStyle.make({
  system: "additive",
  additiveSymbols: [
    [10, "X"],
    [5, "V"],
    [0, "z"],
  ],
});

// @ts-expect-error -- C1 no engine keeps an image as a symbol
CounterStyle.make({ system: "cyclic", symbols: [Css.url("/a.png")] });

CounterStyle.make({
  system: "additive",
  // @ts-expect-error -- C2 the weights fall
  additiveSymbols: [
    [1, "I"],
    [5, "V"],
  ],
});

CounterStyle.make({
  system: "additive",
  // @ts-expect-error -- C3 two equal weights
  additiveSymbols: [
    [5, "V"],
    [5, "v"],
  ],
});

// @ts-expect-error -- C4 a weight is 0 or more
CounterStyle.make({ system: "additive", additiveSymbols: [[-1, "I"]] });

// @ts-expect-error -- C5 the first number is whole
CounterStyle.make({ system: "fixed", first: 1.5, symbols: ["a"] });

// @ts-expect-error -- C6 a range is its lower end first
CounterStyle.make({ system: "cyclic", symbols: ["a"], range: [[10, 1]] });

// @ts-expect-error -- C7 a range's ends are whole
CounterStyle.make({ system: "cyclic", symbols: ["a"], range: [[1.5, 3]] });

// @ts-expect-error -- C8 a pad is 0 or more
CounterStyle.make({ system: "cyclic", symbols: ["a"], pad: [-1, "0"] });

// @ts-expect-error -- C9 an option of another system
CounterStyle.make({ system: "cyclic", symbols: ["a"], additiveSymbols: [[1, "I"]] });

// @ts-expect-error -- C10 and its mirror: an additive system has no symbols
CounterStyle.make({ system: "additive", additiveSymbols: [[1, "I"]], symbols: ["a"] });

// --- FontPalette ------------------------------------------------------------------------------

const colored = FontFace.family(FontFace.make({ sources: [FontFace.local("Inter")] }));

Look.make({
  fontFamily: colored,
  fontPalette: FontPalette.make(colored, {
    base: "dark",
    colors: [
      [0, "#ff0000"],
      [1, "#00f8"],
    ],
  }),
});

FontPalette.make(colored, { base: 0 });

// @ts-expect-error -- P1 a base palette is 0 or more
FontPalette.make(colored, { base: -1 });

// @ts-expect-error -- P2 and a whole number
FontPalette.make(colored, { base: 1.5 });

// @ts-expect-error -- P3 a widened number is read by no check
FontPalette.make(colored, { base: Number("1") });

// @ts-expect-error -- P4 a color is written in hex
FontPalette.make(colored, { colors: [[0, "red"]] });

// @ts-expect-error -- P5 of three, four, six or eight digits
FontPalette.make(colored, { colors: [[0, "#12"]] });

// @ts-expect-error -- P6 an index is 0 or more
FontPalette.make(colored, { colors: [[-1, "#000000"]] });

// @ts-expect-error -- P7 a color or more
FontPalette.make(colored, { colors: [] });

// @ts-expect-error -- P8 a family FontFace.family made, no stack with a generic family
FontPalette.make(Css.fontStack(colored, "sans-serif"), {});

// @ts-expect-error -- P9 an option of no palette
FontPalette.make(colored, { colours: [[0, "#000000"]] });

// @ts-expect-error -- P10 a palette is made by FontPalette.make
Look.make({ fontPalette: Css.dashed("muted") });

// --- Page -------------------------------------------------------------------------------------

Look.make({
  page: Page.make({
    size: "auto",
    marginSafety: "clamp",
    margins: { top: "-5mm", right: "10%", bottom: "auto", left: 0 },
    first: { size: "210mm" },
    blank: { margins: { top: "1mm" } },
  }),
});

Page.make({ size: ["10vw", "20vh"] });

// @ts-expect-error -- P1 no engine reads a sheet's size in percentages
Page.make({ size: ["50%", "50%"] });

// @ts-expect-error -- P2 a size is 0 or more
Page.make({ size: ["-1mm", "10mm"] });

// @ts-expect-error -- P3 a paper no engine reads
Page.make({ size: "a2" });

// @ts-expect-error -- P4 a page sets something
Page.make({});

// @ts-expect-error -- P5 a length as JavaScript prints its number
Page.make({ margins: { top: "1e2mm" } });

// @ts-expect-error -- P6 an option a page does not have
Page.make({ size: "a4", marks: "crop" });

// --- PositionTry and anchors ------------------------------------------------------------------

const tip = Css.anchorName("typesTip");

Look.make({ anchorName: tip });

Look.make({ anchorName: Css.list(tip, Css.anchorName("typesOther")) });

Look.make({ positionTryFallbacks: PositionTry.make({ positionAnchor: tip }) });

Look.make({ position: "absolute", insetBlockStart: Css.anchor("end", { of: tip }) });

// @ts-expect-error -- A1 an anchor is made by Css.anchorName, not by Css.dashed
Look.make({ positionAnchor: Css.dashed("tip") });

// @ts-expect-error -- A2 an anchor's name is no keyword
Css.anchorName("none");

// --- ViewTransition ---------------------------------------------------------------------------

const slow = ViewTransition.makeClass("typesSlow", { group: { animationDuration: "1s" } });

Look.make({
  viewTransitionName: ViewTransition.exposed("typesHero", {
    group: { animationName: { [Cond.reducedMotion]: "none" } },
    navigation: "none",
    types: ["slide", "fade"],
  }),
  viewTransitionClass: Css.list(
    slow,
    ViewTransition.makeClass("typesFast", { old: { opacity: 0 } }),
  ),
});

ViewTransition.make("-card", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
  types: "none",
});

// @ts-expect-error -- V1 a name is no keyword of CSS
ViewTransition.make("none", { group: { animationName: { [Cond.reducedMotion]: "none" } } });

// @ts-expect-error -- V2 nor match-element, where a transition is named
ViewTransition.exposed("match-element", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
});

// Any other text is a name, written as an identifier: `\31 a`, `two\ words`, `été`, `--x`.
ViewTransition.make("1a", { group: { animationName: { [Cond.reducedMotion]: "none" } } });

ViewTransition.make("two words", { group: { animationName: { [Cond.reducedMotion]: "none" } } });

ViewTransition.make("été", { group: { animationName: { [Cond.reducedMotion]: "none" } } });

ViewTransition.make("--x", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
  types: ["1x"],
});

const still = { animationName: { [Cond.reducedMotion]: "none" } } as const;

// @ts-expect-error -- V3 a name is one character or more
ViewTransition.make("", { group: still });

// @ts-expect-error -- V6 a type is a name
ViewTransition.make("typesTypes", { group: still, types: [""] });

// @ts-expect-error -- V7 a class draws a part
ViewTransition.makeClass("typesEmpty", {});

// @ts-expect-error -- V8 a class is made by ViewTransition.makeClass
Look.make({ viewTransitionClass: Css.ident("card") });

// --- Lists read side by side, put together ----------------------------------------------------

const fade = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

// A part takes no branch, so its keyframes move nothing: a scale is refused there.
const rise = Look.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

const grow = Look.keyframes({ from: { scale: 0.5 }, to: { scale: 1 } });

ViewTransition.make("typesMoving", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
  // @ts-expect-error -- keyframes that move, in a part with no answer under reduced motion
  new: { animationName: grow },
});

ViewTransition.make("typesLists", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
  new: { animationName: Css.list(fade, rise), animationDuration: Css.list("200ms", "300ms") },
});

ViewTransition.make("typesUneven", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
  // @ts-expect-error -- L1 two names and three durations inside a rule
  new: { animationName: Css.list(fade, rise), animationDuration: Css.list("1s", "2s", "3s") },
});

const named = Look.make({
  animationName: { [Cond.not(Cond.reducedMotion)]: Css.list(fade, rise) },
});

Look.merge(named, Look.make({ animationDuration: Css.list("1s", "2s") }));

// @ts-expect-error -- L2 two names in one look, three durations in another
Look.merge(named, Look.make({ animationDuration: Css.list("1s", "2s", "3s") }));

const timed = Look.make({
  animationName: { [Cond.not(Cond.reducedMotion)]: Css.list(fade, rise) },
  animationDuration: "1s",
});

Look.replace(timed, Look.make({ animationDuration: Css.list("1s", "2s") }));

// @ts-expect-error -- L3 a duration of three replaced over two names
Look.replace(timed, Look.make({ animationDuration: Css.list("1s", "2s", "3s") }));

// --- FontFeatures -----------------------------------------------------------------------------

const lettered = FontFace.family(FontFace.make({ sources }));

const alternates = FontFeatures.make(lettered, {
  swash: { flourish: 1, plain: 0 },
  styleset: { rounded: [3, 5] },
  characterVariant: { zero: [2, 1], slash: [3] },
});

Look.make({
  fontFamily: lettered,
  fontVariantAlternates: FontFeatures.alternates(alternates, {
    swash: "flourish",
    styleset: ["rounded"],
    characterVariant: ["zero", "slash"],
    historicalForms: true,
  }),
});

Look.make({ fontVariantAlternates: "historical-forms" });

// @ts-expect-error -- a name the rule's @swash lacks
FontFeatures.alternates(alternates, { swash: "rounded" });

// @ts-expect-error -- a kind of alternate the rule has no name of
FontFeatures.alternates(alternates, { ornaments: "flourish" });

// @ts-expect-error -- one swash at a time
FontFeatures.alternates(alternates, { swash: ["flourish", "plain"] });

// @ts-expect-error -- a name given twice
FontFeatures.alternates(alternates, { characterVariant: ["zero", "zero"] });

// @ts-expect-error -- historical-forms alone is the keyword
FontFeatures.alternates(alternates, { historicalForms: true });

// @ts-expect-error -- an index below 0
FontFeatures.make(lettered, { swash: { a: -1 } });

// @ts-expect-error -- an index with a fraction
FontFeatures.make(lettered, { swash: { a: 1.5 } });

// @ts-expect-error -- a swash has one index
FontFeatures.make(lettered, { swash: { a: [1, 2] } });

// @ts-expect-error -- and it is a number
FontFeatures.make(lettered, { swash: { a: [1] } });

// @ts-expect-error -- the indices of a set are a list, one of them too
FontFeatures.make(lettered, { styleset: { a: 1 } });

// @ts-expect-error -- an index is at most 2147483647, as an engine reads it
FontFeatures.make(lettered, { swash: { a: 2147483648 } });

// @ts-expect-error -- a kind is named or left out
FontFeatures.make(lettered, { stylistic: undefined, swash: { a: 1 } });

// @ts-expect-error -- the names of a set are a list, one of them too
FontFeatures.alternates(alternates, { styleset: "rounded" });

// @ts-expect-error -- and a swash's name is text
FontFeatures.alternates(alternates, { swash: ["flourish"] });

// @ts-expect-error -- a character variant has two at most
FontFeatures.make(lettered, { characterVariant: { a: [1, 2, 3] } });

// @ts-expect-error -- a keyword of CSS is no name
FontFeatures.make(lettered, { swash: { inherit: 1 } });

// @ts-expect-error -- no engine reads @historical-forms
FontFeatures.make(lettered, { historicalForms: { a: 1 } });

// @ts-expect-error -- a kind with no name
FontFeatures.make(lettered, { swash: {} });

// @ts-expect-error -- no kind of alternate
FontFeatures.make(lettered, {});

// @ts-expect-error -- a value of the rule is no value of fontVariantAlternates
Look.make({ fontVariantAlternates: alternates });

// --- CustomFunction ---------------------------------------------------------------------------

const gutter = CustomFunction.make({ size: "length", steps: "number" }, "length", (p) =>
  Css.times(p.size, p.steps),
);

Look.make({ paddingInline: CustomFunction.call(gutter, { size: "1rem", steps: 2 }) });

// @ts-expect-error -- a length is no color
Look.make({ color: CustomFunction.call(gutter, { size: "1rem", steps: 2 }) });

// @ts-expect-error -- an argument of another kind
CustomFunction.call(gutter, { size: "#ffffff", steps: 2 });

// @ts-expect-error -- an argument left out
CustomFunction.call(gutter, { size: "1rem" });

// @ts-expect-error -- a name that is no parameter
CustomFunction.call(gutter, { size: "1rem", steps: 2, depth: 3 });

// @ts-expect-error -- a result of another kind than returned
CustomFunction.make({ size: "length" }, "color", (p) => p.size);

// @ts-expect-error -- no key takes a resolution
CustomFunction.make({}, "resolution", () => "1dppx");

const spaced = CustomFunction.make(
  { size: "length", steps: { kind: "number", otherwise: 2 } },
  "length",
  (p) => Css.times(p.size, p.steps),
);

Look.make({ paddingInlineStart: CustomFunction.call(spaced, { size: "1rem" }) });

// @ts-expect-error -- a parameter with no default has an argument
CustomFunction.call(spaced, { steps: 3 });

// @ts-expect-error -- a default is a value of its parameter's kind
CustomFunction.make({ a: { kind: "length", otherwise: "#ffffff" } }, "length", () => "1px");

// @ts-expect-error -- and is written as a key reads it
CustomFunction.make({ a: { kind: "length", otherwise: "1e3px" } }, "length", () => "1px");

const doubled = Css.times("1px", 2);

// @ts-expect-error -- a default is written as text: a value Css makes may read a token
CustomFunction.make({ a: { kind: "length", otherwise: doubled } }, "length", () => "1px");

// @ts-expect-error -- historical forms are turned on by true, or left out
FontFeatures.alternates(alternates, { swash: "flourish", historicalForms: false });

// @ts-expect-error -- an alternate is named or left out, as a kind of make is
FontFeatures.alternates(alternates, { swash: "flourish", ornaments: undefined });

// --- A view transition under reduced motion (WCAG 2.2 2.3.3) -------------------------------------

// @ts-expect-error -- the group moves under reduced motion: the browser's own animation of it
ViewTransition.make("typesGroupLeft");

// @ts-expect-error -- the same where the group is given and says nothing of its animation
ViewTransition.make("typesGroupSilent", { group: { animationDuration: "300ms" } });

// @ts-expect-error -- keyframes that move, under reduced motion too
ViewTransition.make("typesGroupMoves", { group: { animationName: grow } });

ViewTransition.make("typesGroupStill", {
  group: { animationDuration: "300ms", animationName: { [Cond.reducedMotion]: "none" } },
});

ViewTransition.make("typesGroupSlide", {
  group: { animationName: { rest: grow, [Cond.reducedMotion]: fade } },
  new: { animationName: { [Cond.not(Cond.reducedMotion)]: grow } },
});

ViewTransition.exposed("typesGroupNone", { group: { animationName: "none" } });

// A class's parts take the same branches; its transitions answer for their groups.
ViewTransition.makeClass("typesClassSlide", {
  old: { animationName: { rest: grow, [Cond.reducedMotion]: "none" } },
});

ViewTransition.make("typesGroupHover", {
  // @ts-expect-error -- a part is the document's: a branch of a state holds nowhere there
  group: { animationName: { [Cond.reducedMotion]: "none" }, opacity: { [Cond.hover]: 0.5 } },
});
