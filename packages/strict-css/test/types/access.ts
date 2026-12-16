// What a reader is owed, as the types hold it: each refused program under a `@ts-expect-error`,
// and the program that answers it beside it, which must compile. The sentences are compared in
// test/messages/errs.ts, and the run's refusals in test/access.test.ts.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Forced from "../../src/Forced.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Reveal from "../../src/Reveal.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import * as TypeScale from "../../src/TypeScale.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";
import { size } from "../animated.ts";

const row = Cond.mark("accessRow");

// Frames that move, which keyframes take only with their answer under reduced motion.
const sliding = { from: { translate: "0px" }, to: { translate: "8px" } } as const;

const fade = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const tint = Motion.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

const forced = Cond.forcedColors;

const reduced = Cond.reducedMotion;

// --- Generated content ---------------------------------------------------------------------------

// @ts-expect-error -- text of content with nothing in its place for a screen reader
Look.make({ "::before": { content: Css.str("★ New") } });

// @ts-expect-error -- content of text that says nothing in its place
Css.content([Css.str("★ New")]);

// @ts-expect-error -- content of an image that says nothing in its place
Css.content([Css.url("/star.svg")]);

Look.make({ "::before": { content: Css.str("") } });

Look.make({ "::before": { content: Css.content([Css.str("★ New")], { alt: "" }) } });

Look.make({ "::after": { content: Css.content([Css.str("*")], { alt: "required" }) } });

// @ts-expect-error -- the text of an attribute, which a screen reader reads as text
Css.content([Css.attr("data-label")]);

// @ts-expect-error -- the text of an attribute after quiet text
Css.content([Css.str(""), Css.attr("data-label")]);

// @ts-expect-error -- an image on the key, with nothing in its place
Look.make({ "::before": { content: Css.url("/a.svg") } });

// @ts-expect-error -- a gradient on the key
Look.make({ "::before": { content: Css.linearGradient("right", "#000000", "#ffffff") } });

// @ts-expect-error -- an image set on the key
Look.make({ "::before": { content: Css.imageSet([Css.url("/a.svg"), "1x"]) } });

// @ts-expect-error -- the text of an attribute on the key
Look.make({ "::before": { content: Css.attr("data-label") } });

// @ts-expect-error -- on the element too
Look.make({ content: Css.attr("data-label") });

// @ts-expect-error -- a counter on the key: it is written through Css.content
Look.make({ "::before": { content: Css.counter(Css.ident("step")) } });

// @ts-expect-error -- a quotation mark on the key
Look.make({ "::before": { content: "open-quote" } });

// A counter, a quotation mark and quiet text need no alt: a counter is read as a list's number
// is, and spaces, `.`, `,`, `:` and brackets as nothing.
Css.content([Css.counter(Css.ident("step"))]);

Look.make({
  "::before": { content: Css.content([Css.counter(Css.ident("step")), Css.str(". ")]) },
});

Look.make({ "::before": { content: Css.content(["open-quote"]) } });

Look.make({ "::before": { content: Css.str(" ") } });

Look.make({ "::before": { content: Css.content([Css.attr("data-label")], { alt: "" }) } });

Look.make({ "::before": { content: Css.content([Css.url("/a.svg")], { alt: "Star" }) } });

Look.make({ "::before": { content: "none" } });

Look.make({ "::marker": { content: Css.str("–") } });

// A quotation mark open-quote draws is read as generated text: it is punctuation alone.
// @ts-expect-error -- a mark that says something
Css.quotes(["Warning: ", "!"]);

// @ts-expect-error -- and one at a depth below
Css.quotes(["«", "»"], ["(see ", ")"]);

Css.quotes(["«\u00a0", "\u00a0»"], ["“", "”"]);

// --- Motion under reduced motion (M1, M2, M3) ------------------------------------------------
//
// The answer to reduced motion is the value's: `Motion.keyframes` for keyframes that move,
// `Motion.transitions` for transitions, `Motion.smoothScroll` for smooth scrolling. A branch of
// `Cond.reducedMotion` that an author wrote of `animationName` is refused: a1 found keyframes the
// run read as still that it did not hold, and an answer nested under another branch.

// @ts-expect-error -- keyframes that move, with no answer
Motion.keyframes(sliding);

// @ts-expect-error -- keyframes that move ask for their answer
Motion.keyframes(sliding, {});

// @ts-expect-error -- an answer that moves too
Motion.keyframes(sliding, { reduced: Motion.keyframes(sliding, { reduced: "none" }) });

const slid = Motion.keyframes(sliding, { reduced: fade });

// Still keyframes take no answer, and may be given one.
Motion.keyframes({ from: { opacity: 0 } }, { reduced: "none" });

// Keyframes are run by Motion.animate alone: a look writes no key of an animation (owner's
// decision 1, keyframes only through Motion).
// @ts-expect-error -- keyframes named by a look
Look.make({ animationName: slid });

// @ts-expect-error -- a duration written by a look
Look.make({ animationDuration: "1s" });

// @ts-expect-error -- under a pseudo-element
Look.make({ "::before": { animationName: slid } });

Look.make({ "::before": Motion.animations(Motion.animate(slid, { duration: "200ms" })) });

Motion.animations(Motion.animate(slid, { duration: "200ms", easing: "ease-out" }));

Motion.animations(
  Motion.animate(fade, { duration: "1s" }),
  Motion.animate(tint, { duration: "2s" }),
);

// @ts-expect-error -- keyframes no constructor made
Motion.animate("slide", { duration: "1s" });

// @ts-expect-error -- an animation of no duration
Motion.animate(fade, {});

// Every stop and delay known (S7): a delay and a count are literals, whose frames the build reads.
// A negative delay or half a run is known too: on text the build refuses the frame between two
// stops it holds (round c1 C11, round c3), and a decor takes it.
Motion.animate(fade, { duration: "1s", delay: "150ms", iterations: 3 });

Motion.animate(fade, { duration: "1s", iterations: "infinite", direction: "alternate" });

Motion.animate(fade, { duration: "1s", delay: "-500ms", iterations: 0.5, fill: "forwards" });

// @ts-expect-error -- round c2 N3: a delay through a token, a moment the build does not know
Motion.animate(fade, { duration: "1s", delay: Css.minus("0s", "1s") });

// @ts-expect-error -- a delay by condition
Motion.animate(fade, { duration: "1s", delay: { rest: "0s", [Cond.hover]: "1s" } });

// @ts-expect-error -- a count below 0
Motion.animate(fade, { duration: "1s", iterations: -1 });

// @ts-expect-error -- an option that is none
Motion.animate(fade, { duration: "1s", speed: 2 });

// Round keys2 C1, F4: a frame added to the element's own value draws a value neither states.
// @ts-expect-error -- a composition with the element's own value
Motion.animate(fade, { duration: "1s", fill: "forwards", composition: "add" });

Motion.animate(fade, { duration: "1s", playState: { rest: "running", [Cond.hover]: "paused" } });

// By condition of the element, as a whole.
Motion.animations({
  rest: [Motion.animate(fade, { duration: "1s" })],
  [Cond.active]: [Motion.animate("none", { duration: "0s" })],
});

Motion.animations({
  rest: [Motion.animate("none", { duration: "0s" })],
  [Cond.active]: [Motion.animate(slid, { duration: "200ms" })],
});

// @ts-expect-error -- an answer to reduced motion written by hand
Motion.animations({
  rest: [Motion.animate(slid, { duration: "200ms" })],
  [reduced]: [Motion.animate(fade, { duration: "200ms" })],
});

// @ts-expect-error -- smooth scrolling written by hand
Look.make({ scrollBehavior: "smooth" });

// @ts-expect-error -- and with its answer by hand
Look.make({ scrollBehavior: { [Cond.not(reduced)]: "smooth" } });

Look.make({ scrollBehavior: "auto" });

Look.merge(Motion.smoothScroll, Look.make({ overflowBlock: "auto" }));

// M2: transitions are written by `Motion.transitions`, one list.

// @ts-expect-error -- a1 P24: a transition of translate of 300ms, written by hand
Look.make({ transitionProperty: Css.props("translate"), transitionDuration: "300ms" });

// @ts-expect-error -- a duration alone, which is a transition of all
Look.make({ transitionDuration: "200ms" });

// @ts-expect-error -- in a pseudo-element: a3 ::details-content moved under reduced motion
Look.make({ "::details-content": { transitionDuration: "200ms" } });

// @ts-expect-error -- a move whose duration is not 0s under reduced motion
Motion.move("translate", "300ms");

// @ts-expect-error -- b3: a move of 1ms is still a move
Motion.move("scale", "1ms");

// @ts-expect-error -- a fade of a key that moves
Motion.fade("scale", "150ms");

// @ts-expect-error -- and of keys of which one moves
Motion.fade(Css.props("opacity", "scale"), "150ms");

const moving = Token.consts("accessMoving", { fast: Motion.calmed("150ms"), slow: "300ms" });

// @ts-expect-error -- a token whose default does not answer reduced motion
Motion.move("scale", moving.slow);

Motion.move("scale", moving.fast);

Motion.move("translate", Motion.calmed("300ms"), Css.cubicBezier(0.2, 0, 0, 1));

// Round c1: the types took a move of all and of a key that is none, which the run refuses.
// @ts-expect-error -- all moves every key
Motion.move("all", Motion.calmed("150ms"));

// @ts-expect-error -- a key that is none
Motion.move("bogus", Motion.calmed("150ms"));

// A group of colors moves nothing: a fade takes it, as the run does.
Motion.fade("borderColor", "150ms");

// A theme of a calm token stays calm (round c1: a plain 900ms moved under reduced motion).
const calmMoves = Token.vars("accessCalmMoves", { fast: Motion.calmed("150ms") });

Token.theme(calmMoves, { fast: Motion.calmed("900ms") });

Token.theme(calmMoves, { fast: "0s" });

// @ts-expect-error -- a plain duration where the default is calm
Token.theme(calmMoves, { fast: "900ms" });

Motion.move("translate", "0s");

Look.make({
  "::details-content": Motion.transitions(
    Motion.move("blockSize", Motion.calmed("200ms")),
    Motion.fade("opacity", "200ms"),
  ),
});

// Round c1: transitions beside the pseudo-element's own fields, in one look.
Look.make({
  "::details-content": Look.merge(
    Motion.transitions(Motion.move("blockSize", Motion.calmed("200ms"))),
    Look.make({ blockSize: "0px", overflowBlock: "clip" }),
  ),
});

Look.merge(
  Look.make({ scale: { rest: 1, [Cond.hover]: 1.05 } }),
  Motion.transitions({
    rest: [Motion.fade("backgroundColor", "0s"), Motion.move("scale", Motion.calmed("100ms"))],
    [Cond.hover]: [Motion.fade("backgroundColor", "100ms"), Motion.move("scale", "0s")],
  }),
);

// --- Colors under forced colors (X1, X2) -------------------------------------------------------
//
// A branch of `Cond.forcedColors` of a key that carries a color is refused, alone, negated, with
// another condition or nested: the answer is `Forced.as` in the value, and none is owed, as the
// browser replaces an author's color with the user's. a1 and a3 found answers through a token's
// default, `Css.when` and a theme, wide keywords, Mark and AccentColor, and keys the check did
// not list.

const forcedInks = Token.vars("accessForced", {
  ink: "#171717",
  line: Forced.as("#cccccc", "GrayText"),
});

// @ts-expect-error -- a system color by hand
Look.make({ color: { rest: "#171717", [forced]: Css.system("CanvasText") } });

// and nested under another condition
Look.make({
  borderColor: {
    rest: "#cccccc",
    // @ts-expect-error -- the answer is Forced.as in the value
    [Cond.hover]: { rest: "#999999", [forced]: Css.system("Highlight") },
  },
});

// and with another condition joined
Look.make({
  // @ts-expect-error -- the answer is Forced.as in the value
  borderColor: { rest: "#cccccc", [Cond.and(forced, Cond.moreContrast)]: Css.system("ButtonText") },
});

// @ts-expect-error -- and negated
Look.make({ borderColor: { rest: "#cccccc", [Cond.not(forced)]: "#999999" } });

// @ts-expect-error -- a3: a wide keyword as an answer
Look.make({ borderColor: { rest: "#cccccc", [forced]: "inherit" } });

// @ts-expect-error -- a2: Mark, which keeps one color in every palette
Look.make({ textDecorationColor: { rest: "#cccccc", [forced]: Css.system("Mark") } });

// a shadow under forced colors
Look.make({
  // @ts-expect-error -- a shadow under forced colors is refused
  boxShadow: { rest: Css.shadow({ spread: "1px", color: "#cccccc" }), [forced]: "none" },
});

// @ts-expect-error -- a1: a token's default with a hex under forced colors
Token.vars("accessForcedDefault", { ink: { rest: "#171717", [forced]: "#000000" } });

// @ts-expect-error -- a theme's value by hand
Token.theme(forcedInks, { ink: { rest: "#171717", [forced]: Css.system("CanvasText") } });

// @ts-expect-error -- a2: the fill of text under forced colors
Look.make({ WebkitTextFillColor: { rest: "#171717", [forced]: Css.system("CanvasText") } });

// @ts-expect-error -- a3: Css.when under forced colors
Look.make({ color: Css.when([[forced, Css.system("CanvasText")]], "#171717") });

// A key that carries no color keeps it.
Look.make({ visibility: { rest: "visible", [forced]: "hidden" } });

Look.make({ borderStyle: { rest: "none", [forced]: "solid" } });

Look.make({ borderColor: Forced.as("#cccccc", "GrayText") });

Look.make({
  borderColor: {
    rest: Forced.as("#cccccc", "GrayText"),
    [Cond.hover]: Forced.as("#999999", "Highlight"),
  },
});

Look.make({ borderColor: forcedInks.line });

Look.make({ color: Forced.as(forcedInks.ink, "currentColor") });

Surface.decor({ fill: Forced.as("#cccccc", "GrayText") });

// @ts-expect-error -- text by name is a surface's pair: a key of text takes currentColor alone
Look.make({ color: Forced.as("#171717", "CanvasText") });

// @ts-expect-error -- a name the palette does not set
Forced.as("#cccccc", "Mark");

// @ts-expect-error -- X2: forcedColorAdjust is a statement
Look.make({ forcedColorAdjust: "none" });

// @ts-expect-error -- b3: preserve-parent-color read as auto
Look.make({ forcedColorAdjust: "preserve-parent-color" });

// @ts-expect-error -- and auto, the default
Look.make({ forcedColorAdjust: "auto" });

Look.merge(
  Forced.keep({ because: "a swatch shows the theme's own accent" }),
  Surface.decor({ fill: "#0068d6" }),
);

// @ts-expect-error -- a statement's reason is a sentence
Forced.keep({ because: "" });

declare const reason: string;

// @ts-expect-error -- and a string literal, which the report lists
Forced.keep({ because: reason });

// X3: a pair at rest for a fill clear at rest marks no state under forced colors (round c1).
Surface.own({
  label: "accessOption",
  fill: { rest: "transparent", [Cond.aria("selected", "true")]: "#0068d6" },
  ink: "#171717",
  // @ts-expect-error -- every option would draw in Highlight
  forced: Forced.pair("highlight"),
});

Surface.own({
  label: "accessOption",
  fill: { rest: "#0068d600", [Cond.aria("selected", "true")]: "#0068d6" },
  ink: "#171717",
  // @ts-expect-error -- and a hex of an alpha below 1
  forced: Forced.pair("highlight"),
});

// Round c2: and Css.alpha of 0, which the types and the run took.
Surface.own({
  label: "accessOption",
  fill: { rest: Css.alpha("#000000", 0), [Cond.aria("selected", "true")]: "#eeeeee" },
  ink: "#171717",
  // @ts-expect-error -- Css.alpha of 0 at rest
  forced: Forced.pair("highlight"),
});

Surface.own({
  label: "accessOption",
  fill: { rest: "transparent", [Cond.aria("selected", "true")]: "#0068d6" },
  ink: "#171717",
  forced: {
    rest: Forced.pair("canvas"),
    [Cond.aria("selected", "true")]: Forced.pair("highlight"),
  },
});

// X3: text under forced colors is a surface's pair.
Surface.own({
  label: "accessPair",
  fill: "#e6f0fb",
  ink: "#171717",
  forced: Forced.pair("highlight"),
});

Surface.own({
  label: "accessPairs",
  fill: "#0068d6",
  ink: "#ffffff",
  forced: { rest: Forced.pair("highlight"), [Cond.disabled]: Forced.pair("inactive") },
});

// @ts-expect-error -- a role the table does not have
Forced.pair("mark");

// --- An element shown under the pointer ----------------------------------------------------------

// A key that can hide what the element draws is not branched by the pointer, whatever its values:
// hiding by the pointer is Reveal.onHover's alone (owner's answer 5).
const pointed = Cond.and(Cond.within(row, Cond.hover), Cond.hoverable);

// @ts-expect-error -- shown under the pointer alone
Look.make({ opacity: { rest: 0, [pointed]: 1 } });

Look.make({
  // @ts-expect-error -- answered by hand: hiding by the pointer is Reveal.onHover's
  opacity: {
    rest: 0,
    [pointed]: 1,
    [Cond.within(row, Cond.focusWithin)]: 1,
    [Cond.not(Cond.hoverable)]: 1,
  },
});

// @ts-expect-error -- the element's own hover
Look.make({ display: { rest: "none", [Cond.and(Cond.hover, Cond.hoverable)]: "block" } });

// Keys outside the old list of hiding values: each drew a button unseen after Tab (round c1).
// @ts-expect-error -- clipped to nothing
Look.make({ clipPath: { rest: Css.inset("50%"), [pointed]: "none" } });

// @ts-expect-error -- moved off the page
Look.make({ translate: { rest: "-9999px", [pointed]: "0" } });

// @ts-expect-error -- scaled to nothing by a transform
Look.make({ transform: { rest: Css.transform({ scale: 0 }), [pointed]: "none" } });

// @ts-expect-error -- a text size of 0
Look.make({ fontSize: { rest: "0px", [pointed]: "1rem" } });

// @ts-expect-error -- text indented out of its box
Look.make({ textIndent: { rest: "-9999px", [pointed]: "0px" } });

// @ts-expect-error -- a size that hides nothing is refused too: the values are not read
Look.make({ maxBlockSize: { rest: "none", [pointed]: "20rem" } });

// @ts-expect-error -- dimmed under the pointer
Look.make({ opacity: { rest: 1, [Cond.and(Cond.hover, Cond.hoverable)]: 0.5 } });

// @ts-expect-error -- a scale below 0.5
Look.make({ scale: { rest: 0.4, [pointed]: 1 } });

// @ts-expect-error -- a scale of a token
Look.make({ scale: { rest: Css.factors(0.5, 1), [pointed]: 1 } });

// @ts-expect-error -- a translate further than 8px or 0.5rem
Look.make({ translate: { rest: "0px", [pointed]: "-9px" } });

// @ts-expect-error -- a move that takes the element out of sight
Look.make({ translate: { rest: Css.xy("-9999px", 0), [pointed]: "0px" } });

// @ts-expect-error -- an icon's paint clear at rest
Look.make({ fill: { rest: "transparent", [pointed]: "#171717" } });

// @ts-expect-error -- an icon's paint of alpha 0 at rest
Look.make({ stroke: { rest: "#1710", [pointed]: "#171717" } });

// Round c3: an icon's paint clear at rest through Css.alpha or a mix toward transparent, and a
// move of 0.5em of large text (80px of 10rem), each taken by the types and the run.
// @ts-expect-error -- an icon's paint of Css.alpha 0 at rest
Look.make({ fill: { rest: Css.alpha("#000000", 0), [pointed]: "#000000" } });

// @ts-expect-error -- and one mixed toward transparent
Look.make({ fill: { rest: "#171717", [pointed]: Css.mix("#171717", 0, "transparent") } });

// @ts-expect-error -- a hex that lets what is under it show
Look.make({ stroke: { rest: "#171717", [pointed]: "#0058c480" } });

// @ts-expect-error -- a move in em, which no bound holds
Look.make({ translate: { rest: 0, [pointed]: Css.xy("0.5em", "0.5em") } });

// @ts-expect-error -- a turn about an axis, which may draw it edge on
Look.make({ rotate: { rest: "none", [pointed]: Css.turned("x", "90deg") } });

// @ts-expect-error -- a border's width past 8px
Look.make({ borderBlockEndWidth: { rest: "1px", [pointed]: "12px" } });

// @ts-expect-error -- letters spaced past 0.1em
Look.make({ letterSpacing: { rest: "normal", [pointed]: "-0.5em" } });

// Round c3: a stack of avatars raised under the pointer, a gear that turns, a tab whose rule
// thickens, letters spaced a little, a grow written as a percentage, and an icon whose paint
// is a theme's token.
const inkTokens = Token.vars("accessPointerInk", { fg: "#171717", accent: "#0058c4" });

export const pointerTakenC3 = [
  Look.make({ zIndex: { rest: 0, [pointed]: 1 } }),
  Look.make({ rotate: { rest: "0deg", [pointed]: "90deg" } }),
  Look.make({ borderBlockEndWidth: { rest: "1px", [pointed]: "2px" } }),
  Look.make({ letterSpacing: { rest: "normal", [pointed]: "0.05em" } }),
  Look.make({ scale: { rest: "100%", [pointed]: "105%" } }),
  Look.make({ fill: { rest: inkTokens.fg, [pointed]: inkTokens.accent } }),
  Look.make({ fill: { rest: "#171717", [pointed]: Css.alpha("#0058c4", 1) } }),
];

// A lift and a nudge, a grow below 1, a press under a hover, and what the README lists: an
// icon's paint, a shadow of text, a side's border style, a corner and a font's axes (round c2).
export const pointerTaken = [
  Look.make({ translate: { rest: "0px", [pointed]: "-2px" } }),
  Look.make({ translate: { rest: Css.xy(0, "0px"), [pointed]: Css.xy(0, "-0.25rem") } }),
  Look.make({ scale: { rest: 1, [pointed]: 0.95 } }),
  Look.make({ scale: { rest: 0.5, [pointed]: 1 } }),
  Look.make({ scale: { rest: 1, [Cond.hover]: { rest: 1.02, [Cond.active]: 0.98 } } }),
  Look.make({ fill: { rest: "#171717", [pointed]: "#0058c4" } }),
  Look.make({ stroke: { rest: "#171717", [pointed]: "#0058c4" } }),
  Look.make({
    textShadow: { rest: "none", [pointed]: Css.textShadow({ x: 0, y: "1px", color: "#d4d4d4" }) },
  }),
  Look.make({ borderBlockEndStyle: { rest: "none", [pointed]: "solid" } }),
  Look.make({ borderStartStartRadius: { rest: "0px", [pointed]: "4px" } }),
];

Look.make({
  "::after": {
    // @ts-expect-error -- generated text shown on hover alone
    content: { rest: "none", [pointed]: Css.content([Css.str("New")], { alt: "New" }) },
  },
});

// What hides nothing under the pointer: a color the contrast pass reads in every cell, a border,
// a shadow, a decoration, the cursor and a grow from 0.5 to 2.
Look.make({ color: { rest: "#171717", [pointed]: "#000000" } });

Look.make({ textDecorationLine: { rest: "underline", [pointed]: "none" } });

Look.make({ cursor: { rest: "default", [pointed]: "pointer" } });

Look.make({ scale: { rest: 1, [Cond.hover]: 1.05 } });

// A decor faded out at rest and shown on hover (round c3: a mutation that read every decor
// opacity as drawn was caught by no type test).
// @ts-expect-error -- a decor's opacity of 0 at rest
Surface.decor({ fill: "#171717", opacity: { rest: 0, [pointed]: 1 } });

// Round c3: a decor clear at rest and filled on hover is shown by the pointer alone.
// @ts-expect-error -- a decor's fill clear at rest
Surface.decor({ fill: { rest: "#0000", [pointed]: "#000000" } });

// @ts-expect-error -- and through Css.alpha
Surface.decor({ fill: { rest: Css.alpha("#000000", 0), [pointed]: "#000000" } });

Surface.decor({ fill: { rest: "#e5e5e5", [pointed]: "#d4d4d4" } });

// A theme branched by the pointer is of a color or a shadow.
const nums = Token.vars("accessNums", { one: 1, wide: "1px" });

const inksOf = Token.vars("accessInksOf", { ink: "#171717" });

// S4: a look's opacity is a number: a token of one is refused, and a decor takes it.
// @ts-expect-error -- an opacity read through a token
Look.make({ opacity: nums.one });

Surface.decor({ opacity: nums.one });

Token.theme(nums, {
  // @ts-expect-error -- a number a key may hide the element by
  one: { rest: 0, [pointed]: 1 },
});

Token.theme(inksOf, { ink: { rest: "#171717", [pointed]: "#000000" } });

Reveal.onHover(Look.make({ opacity: 0 }), {
  focus: Cond.within(row, Cond.focusWithin),
  touch: "shown",
});

Reveal.onHover(Look.make({ opacity: 0 }), { focus: Cond.focusWithin, touch: "shown" });

Reveal.onHover(Look.make({ visibility: "hidden" }), {
  focus: Cond.within(row, Cond.focusWithin),
  touch: "shown",
});

// @ts-expect-error -- hidden by visibility, it takes no focus of its own
Reveal.onHover(Look.make({ visibility: "hidden" }), { focus: Cond.focusWithin, touch: "shown" });

// @ts-expect-error -- a reveal hides by opacity, visibility or display alone
Reveal.onHover(Look.make({ color: "transparent" }), { focus: Cond.focusWithin, touch: "shown" });

// @ts-expect-error -- focus is a focus
Reveal.onHover(Look.make({ opacity: 0 }), { focus: Cond.hover, touch: "shown" });

// --- Text that zoom doubles ----------------------------------------------------------------------

// @ts-expect-error -- a size of the viewport alone
TypeScale.make({ size: "4vw" });

// Round c3: both terms scale with zoom, so the size doubles at 200%.
TypeScale.make({ size: Css.minus("2rem", "1px") });

// @ts-expect-error -- a term subtracted beside one of the viewport
TypeScale.make({ size: Css.minus("4vw", "1rem") });

// Round c2 N24: an attribute of "1vw" drew 12.8 device px at 100% and at 500%.
// @ts-expect-error -- a size the page gives
TypeScale.make({ size: Css.attrAs("data-size", "length", "1rem") });

// Round c2 N34, N35: a zoom or a scale of a share of the viewport does not double the text.
// @ts-expect-error -- zoomed by a share of the viewport
Look.make({ fontSize: size("1rem"), zoom: Css.progress("100vw", "0px", "1280px") });

// @ts-expect-error -- scaled by a share of the viewport
Look.make({ fontSize: size("1rem"), scale: Css.progress("100vw", "0px", "1280px") });

export const factors = [
  Look.make({ zoom: 2, scale: 0.5 }),
  Look.make({ scale: Css.progress("50%", "0%", "100%") }),
];

// @ts-expect-error -- a size of a container alone, in a branch
Look.make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: "3cqi" } });

// @ts-expect-error -- a calculation of the viewport alone
TypeScale.make({ size: Css.times("4vw", 1) });

// @ts-expect-error -- a rem term of 0 scales nothing
TypeScale.make({ size: Css.plus("0rem", "4vw") });

// @ts-expect-error -- the largest of two of the viewport
TypeScale.make({ size: Css.max("4vw", "2vh") });

// @ts-expect-error -- clamped between sizes of the viewport
TypeScale.make({ size: Css.clamp("1vw", "4vw", "8vw") });

// @ts-expect-error -- rounded to a step: the step is no term
TypeScale.make({ size: Css.round("4vw", "1px") });

// @ts-expect-error -- a mix of two of the viewport
TypeScale.make({ size: Css.calcMix("4vw", 50, "5vw") });

// @ts-expect-error -- random between two of the viewport
TypeScale.make({ size: Css.random("2vw", "4vw") });

// @ts-expect-error -- in a branch
Look.make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: Css.abs("4vw") } });

// @ts-expect-error -- one value Css.when chooses
TypeScale.make({ size: Css.when([[Cond.minWidth("40rem"), "4vw"]], "1rem") });

const sizes = Token.consts("accessSizes", {
  big: "5vw",
  wide: { rest: "1rem", [Cond.minWidth("40rem")]: "4vw" },
  body: size("1rem"),
});

// @ts-expect-error -- a token whose default is of the viewport alone
TypeScale.make({ size: sizes.big });

// @ts-expect-error -- a token one branch of whose default is
TypeScale.make({ size: sizes.wide });

TypeScale.make({ size: sizes.body });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.plus(sizes.body, "1vw") });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.plus("1rem", "1vw") });

// A value held between ends that scale grows with zoom, but the value can be the one chosen.
// @ts-expect-error -- clamp() of a value of the viewport between rems
TypeScale.make({ size: Css.clamp("1rem", "4vw", "1.1rem") });

// A text size min() can choose of the viewport alone stays as it is once it is the least.
// @ts-expect-error -- min() of a rem and a length of the viewport
TypeScale.make({ size: Css.min("1rem", "4vw") });

// @ts-expect-error -- clamp() whose least end does not scale, and whose value can be chosen
TypeScale.make({ size: Css.clamp("0px", "4vw", "3rem") });

// clamp() of a least end of the viewport is max() of it and a rem, which a wide window chooses.
// @ts-expect-error -- clamp() of a least end of the viewport
TypeScale.make({ size: Css.clamp("4vw", "1rem", "3rem") });

// @ts-expect-error -- random() can draw its least end
TypeScale.make({ size: Css.random("4vw", "3rem") });

// Every engine draws it at 102.4 device pixels at 100%, 200% and 500% zoom in a 2560px window.
// @ts-expect-error -- max() of a rem and a length of the viewport
TypeScale.make({ size: Css.max("1rem", "4vw") });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.max("1rem", Css.plus("1rem", "1vw")) });

// A scaling term subtracted shrinks with zoom: 4.8 device pixels at 100% in a 320px window, 0 at
// 200%.
// @ts-expect-error -- a rem subtracted from a length of the viewport
TypeScale.make({ size: Css.minus("4vw", "0.5rem") });

// @ts-expect-error -- a negative rem
TypeScale.make({ size: Css.plus("4vw", "-0.5rem") });

// @ts-expect-error -- a rem multiplied by a negative number
TypeScale.make({ size: Css.plus("4vw", Css.times("1rem", -0.5)) });

// @ts-expect-error -- divided by one
TypeScale.make({ size: Css.plus("4vw", Css.over("1rem", -2)) });

// @ts-expect-error -- 16px less 1rem, which is no term
TypeScale.make({ size: Css.minus(Css.plus("4vw", "16px"), "1rem") });

// @ts-expect-error -- multiplied by a number whose sign is not known
TypeScale.make({ size: Css.plus("4vw", Css.times("1rem", Css.siblingIndex)) });

// @ts-expect-error -- a token whose default subtracts it
TypeScale.make({ size: Token.consts("accessLess", { less: Css.minus("4vw", "0.5rem") }).less });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.minus("2rem", "1vw") });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.plus("1rem", Css.times("1vw", -1)) });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.min("3rem", Css.plus("1rem", "4vw")) });

// A term below 1 scales, printed with no leading 0 or not.
// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.plus("1vw", "0.875rem") });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: Css.plus("0.5em", "2vw") });

// A term that draws 0 whatever zoom is, is no term that scales.
// @ts-expect-error -- a rem multiplied by 0
TypeScale.make({ size: Css.plus(Css.times("1rem", 0), "4vw") });

// @ts-expect-error -- a difference of two equal terms
TypeScale.make({ size: Css.plus(Css.minus("1rem", "1rem"), "4vw") });

// @ts-expect-error -- a sum of a term and its negation
TypeScale.make({ size: Css.plus(Css.plus("1rem", "-1rem"), "4vw") });

// @ts-expect-error -- a length of the viewport multiplied by a number is one still
TypeScale.make({ size: Css.times("0.5vw", 8) });

// A call of a custom function is what its arguments and its result are together.
const passes = CustomFunction.make({ s: "length" }, "length", (p) => p.s);

// @ts-expect-error -- a call given a length of the viewport alone
TypeScale.make({ size: CustomFunction.call(passes, { s: "4vw" }) });

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: CustomFunction.call(passes, { s: Css.plus("1rem", "4vw") }) });

const grows = CustomFunction.make({ s: "length" }, "length", (p) => Css.plus(p.s, "1rem"));

// @ts-expect-error -- S10: a length of the viewport outside Css.fluid
TypeScale.make({ size: CustomFunction.call(grows, { s: "4vw" }) });

// S10: a length of the viewport or a container in a text size is Css.fluid's middle term, between
// bounds of one unit (round c1 Z1: calc(1rem + 1vw) reached 1.95x at 500% in a 5120px window).
TypeScale.make({ size: Css.fluid("1.5rem", Css.plus("1rem", "3vw"), "3.5rem") });

// Round c2: the run refused these bounds, which the types took.
// @ts-expect-error -- a largest bound over 2.5 times the least
Css.fluid("1rem", Css.plus("1rem", "1vw"), "2.6rem");

// @ts-expect-error -- by a ten-thousandth
Css.fluid("1rem", Css.plus("1rem", "1vw"), "2.5001rem");

// @ts-expect-error -- in px
Css.fluid("16px", "4cqi", "41px");

// @ts-expect-error -- a largest bound below the least
Css.fluid("4rem", "4cqi", "2rem");

// @ts-expect-error -- a least of 0
Css.fluid("0rem", "4cqi", "2rem");

// @ts-expect-error -- below 0
Css.fluid("-1rem", "4cqi", "2rem");

// @ts-expect-error -- a bound JavaScript prints no number as
Css.fluid("1rem", "4cqi", "2.50rem");

export const fluidAtBounds = [
  Css.fluid("1.5rem", "3vw", "3.75rem"),
  Css.fluid("16px", "4cqi", "40px"),
  Css.fluid("1rem", "4cqi", "1rem"),
];

TypeScale.make({ size: Css.fluid("16px", "4cqi", "32px") });

// @ts-expect-error -- two bounds of two units
TypeScale.make({ size: Css.fluid("1rem", "4vw", "40px") });

Look.make({ fontSize: { rest: size("1rem"), [Cond.minWidth("40rem")]: size("1.25rem") } });

// Round c3 Z1 to Z3 (SC118): zoom moves the window across a width condition, so sizes branched by
// it are within 2.5 times of each other; the types read sizes of one unit, the build every one.
Look.make({ fontSize: { rest: size("1rem"), [Cond.minWidth("64rem")]: size("2.5rem") } });

// @ts-expect-error -- a heading that grows 3 times past a width
Look.make({ fontSize: { rest: size("1rem"), [Cond.minWidth("64rem")]: size("3rem") } });

Look.make({
  // @ts-expect-error -- and one that shrinks past a density, nested under a state
  fontSize: {
    rest: size("24px"),
    [Cond.hover]: { rest: size("24px"), [Cond.minResolution("2dppx")]: size("8px") },
  },
});

// A state of the element moves no window: a pressed size may be far from the rest.
Look.make({ fontSize: { rest: size("1rem"), [Cond.active]: size("3rem") } });

// Round keys1: sizes of em, of %, a fluid's largest bound and the size keywords were taken by the
// types and refused by the build, or taken by both 3 times apart (medium to xxx-large).
const branchedScale = TypeScale.make({
  body: "1rem",
  em: "1em",
  emLarge: "3em",
  share: "100%",
  shareLarge: "300%",
  display: Css.fluid("2rem", Css.plus("1rem", "3vw"), "4.5rem"),
  kwMedium: "medium",
  kwHuge: "xxx-large",
  kwLarge: "x-large",
});

const wideWindow = Cond.minWidth("48rem");

// @ts-expect-error -- em with em, 3 times apart
Look.make({ fontSize: { rest: branchedScale.em, [wideWindow]: branchedScale.emLarge } });

// @ts-expect-error -- % with %, 3 times apart
Look.make({ fontSize: { rest: branchedScale.share, [wideWindow]: branchedScale.shareLarge } });

Look.make({
  // @ts-expect-error -- 1.5rem beside a fluid size that reaches 4.5rem
  fontSize: { rest: size("1.5rem"), [wideWindow]: branchedScale.display },
});

// @ts-expect-error -- medium (16px) beside xxx-large (48px)
Look.make({ fontSize: { rest: branchedScale.kwMedium, [wideWindow]: branchedScale.kwHuge } });

Look.make({ fontSize: { rest: branchedScale.kwMedium, [wideWindow]: branchedScale.kwLarge } });

Look.make({ fontSize: { rest: size("2rem"), [wideWindow]: branchedScale.display } });

// Round keys2 Z3: 1rem or 2.4rem around 1em or 2.4em, each within 2.5 times, drew text at 0.34 of
// its size at 200% zoom: an em, a % and inherit, shares of the size around, are refused in a size
// branched by the window, within 2.5 times or not; unbranched, they are taken.
const aroundScale = TypeScale.make({ em: "1em", emWide: "1.2em", share: "100%" });

// @ts-expect-error -- em with em, 1.2 times apart
Look.make({ fontSize: { rest: aroundScale.em, [wideWindow]: aroundScale.emWide } });

// @ts-expect-error -- rem beside em
Look.make({ fontSize: { rest: size("1rem"), [wideWindow]: aroundScale.emWide } });

// @ts-expect-error -- inherit beside a size
Look.make({ fontSize: { rest: "inherit", [wideWindow]: size("5.76rem") } });

Look.make({ fontSize: aroundScale.share });

Look.make({ fontSize: { rest: aroundScale.em, [Cond.active]: aroundScale.emWide } });

// Round keys2: sizes of two units are read in pixels, 16px a rem and 4/3px a point.
const mixedScale = TypeScale.make({ twelvePt: "12pt", px41: "41px", px40: "40px", rem3: "3rem" });

// @ts-expect-error -- medium (16px) beside 3rem (48px)
Look.make({ fontSize: { rest: branchedScale.kwMedium, [wideWindow]: mixedScale.rem3 } });

// @ts-expect-error -- 12pt (16px) beside 41px
Look.make({ fontSize: { rest: mixedScale.twelvePt, [wideWindow]: mixedScale.px41 } });

Look.make({ fontSize: { rest: mixedScale.twelvePt, [wideWindow]: mixedScale.px40 } });

Look.make({ fontSize: { rest: size("1rem"), [wideWindow]: mixedScale.px40 } });

// Round keys2: a zoom or a scale written as numbers, branched by the window, within 2.5 times.
// @ts-expect-error -- a zoom of 0.39 in a wide window
Look.make({ zoom: { rest: 1, [wideWindow]: 0.39 } });

// @ts-expect-error -- a scale of 2.6 in a wide window
Look.make({ scale: { rest: "none", [wideWindow]: 2.6 } });

Look.make({ zoom: { rest: 1, [wideWindow]: 0.4 } });

Look.make({ scale: { rest: 1, [Cond.active]: 3 } });

// Round keys2 Z4: text turned 84deg about y in a narrow window drew at a tenth of its width.
// @ts-expect-error -- a turn out of the plane branched by the window
Look.make({ rotate: { rest: Css.turned("y", "84deg"), [wideWindow]: "none" } });

Look.make({ rotate: { rest: "45deg", [wideWindow]: "none" } });

Look.make({ rotate: { rest: Css.turned("y", "84deg"), [Cond.active]: "none" } });

const type = Token.vars("accessType", { size: "1rem", fluid: "4vw" });

// @ts-expect-error -- a theme takes a token that zooms to a size that does not
Token.theme(type, { size: "4vw" });

// @ts-expect-error -- S10: and to one of the viewport outside Css.fluid
Token.theme(type, { size: Css.plus("1rem", "1vw") });

Token.theme(type, { size: Css.fluid("1rem", Css.plus("1rem", "1vw"), "2rem") });

Token.theme(type, { fluid: "5vw" });

// --- A color by color scheme -----------------------------------------------------------------------

Look.make({
  // @ts-expect-error -- a shadow by the system's scheme
  boxShadow: { rest: "none", [Cond.dark]: Css.shadow({ x: 0, y: "1px", color: "#ffffff" }) },
});

Surface.decor({
  image: {
    rest: "none",
    // @ts-expect-error -- a gradient by the system's scheme
    [Cond.dark]: Css.linearGradient("bottom", "#000000", "#111111"),
  },
});

Surface.mask({
  because: "a probe of a mask by the system's scheme",
  image: {
    rest: "none",
    // @ts-expect-error -- under its negation too
    [Cond.not(Cond.dark)]: Css.linearGradient("bottom", "#000000", "#111111"),
  },
});

Look.make({
  // @ts-expect-error -- a drop shadow
  filter: { rest: "none", [Cond.dark]: Css.filter({ dropShadow: { y: "1px", color: "#000000" } }) },
});

Look.make({
  boxShadow: Css.shadow({ x: 0, y: "1px", color: Css.lightDark("#000000", "#ffffff") }),
});

// S5: a look's filter is of shadows; a blur is a decor's.
// @ts-expect-error -- a blur of what text is drawn with
Look.make({ filter: { rest: "none", [Cond.dark]: Css.filter({ blur: "1px" }) } });

Surface.decor({ filter: { rest: "none", [Cond.dark]: Css.filter({ blur: "1px" }) } });

// @ts-expect-error -- a scrollbar's colors by the system's scheme
Look.make({ scrollbarColor: { rest: "auto", [Cond.dark]: Css.seq("#ffffff", "#000000") } });

Look.make({ scrollbarColor: Css.seq(Css.lightDark("#000000", "#ffffff"), "transparent") });

// --- What keyframes draw -------------------------------------------------------------------------

// Keyframes are held as a look's fields: what they draw is drawn as the key would draw it.
// @ts-expect-error -- generated text in a frame
Motion.keyframes({ from: { content: Css.str("") }, to: { content: Css.str("New") } });

Motion.keyframes({ from: { content: Css.str("") }, to: { content: "none" } }, { reduced: "none" });

// @ts-expect-error -- S7: a text size in a frame, even one of a type scale
Motion.keyframes({ from: { fontSize: size("1rem") }, to: { fontSize: size("2rem") } });

// @ts-expect-error -- and one zoom does not double
Motion.keyframes({ from: { fontSize: "4vw" } });

const fill = Motion.keyframes({
  from: { WebkitTextFillColor: "#000000" },
  to: { WebkitTextFillColor: "#ffffff" },
});

const glow = Motion.keyframes(
  {
    from: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
    to: { boxShadow: Css.shadow({ spread: "2px", color: "#000000" }) },
  },
  { reduced: "none" },
);

// Animations by condition: keyframes of a color take no branch of a scheme or forced colors.
const run = (frames: "none") => Motion.animate(frames, { duration: "1s" });

// @ts-expect-error -- keyframes of a color by the system's scheme
Motion.animations({ rest: [run("none")], [Cond.dark]: [Motion.animate(tint, { duration: "1s" })] });

// @ts-expect-error -- and by its negation
Motion.animations({
  rest: [run("none")],
  [Cond.not(Cond.dark)]: [Motion.animate(tint, { duration: "1s" })],
});

// @ts-expect-error -- keyframes of a color under forced colors
Motion.animations({ rest: [run("none")], [forced]: [Motion.animate(tint, { duration: "1s" })] });

// @ts-expect-error -- keyframes of a value that carries a color, by the system's scheme
Motion.animations({ rest: [run("none")], [Cond.dark]: [Motion.animate(glow, { duration: "1s" })] });

Motion.animations({ rest: [run("none")], [Cond.dark]: [Motion.animate(fade, { duration: "1s" })] });

// Keyframes of the fill of text, which forced colors paint in the user's colors.
Motion.animations(Motion.animate(fill, { duration: "1s" }));

// --- A view transition -----------------------------------------------------------------------------

// M4: the stylesheet stops every group under reduced motion, so a transition asks no group.
ViewTransition.make("accessHero", {
  // @ts-expect-error -- keyframes that move, with no answer under reduced motion
  old: { animationName: Motion.keyframes(sliding) },
});

ViewTransition.make("accessHand", {
  // @ts-expect-error -- an answer by hand
  old: {
    animationName: {
      rest: Motion.keyframes(sliding, { reduced: "none" }),
      [Cond.reducedMotion]: "none",
    },
  },
});

ViewTransition.make("accessFade", { old: { animationName: fade } });

ViewTransition.make("accessSlide", { new: { animationName: slid } });

// Round keys1 finding 21: a part's run is held as Motion.animate holds its options.
ViewTransition.make("accessPaused", {
  // @ts-expect-error -- a paused part never ends, and holds the page on its snapshots
  group: { animationName: fade, animationDuration: "1s", animationPlayState: "paused" },
});

ViewTransition.make("accessScrolled", {
  // @ts-expect-error -- a part along a scroll never ends
  group: { animationName: fade, animationDuration: "1s", animationTimeline: Css.scroll() },
});

ViewTransition.make("accessAdded", {
  // @ts-expect-error -- a frame added to the part's own value
  group: { animationName: fade, animationDuration: "1s", animationComposition: "add" },
});

ViewTransition.make("accessEarly", {
  // @ts-expect-error -- a negative delay starts the run between two stops
  new: { animationName: fade, animationDuration: "1s", animationDelay: "-200ms" },
});

ViewTransition.make("accessLate", {
  // @ts-expect-error -- a delay the build does not know
  new: { animationName: fade, animationDuration: "1s", animationDelay: Css.plus("1s", "1s") },
});

ViewTransition.make("accessTimed", {
  new: {
    animationName: fade,
    animationDuration: "1s",
    animationDelay: "120ms",
    animationPlayState: "running",
  },
});

// Round leftovers1: a run or a delay of a day held the page on its snapshots, with input blocked,
// in three engines. Each is a time literal from 0s to 1s, as JavaScript prints it.
ViewTransition.make("accessDay", {
  // @ts-expect-error -- a run of a day
  group: { animationDuration: "86400s" },
});

ViewTransition.make("accessDayDelay", {
  // @ts-expect-error -- a delay of a day
  group: { animationDelay: "86400s" },
});

ViewTransition.make("accessLongDelay", {
  // @ts-expect-error -- a delay over 1s
  group: { animationDelay: "1001ms" },
});

ViewTransition.make("accessReducedDay", {
  // @ts-expect-error -- under reduced motion too, where the snapshots inherit the group's run
  group: { animationDuration: { rest: "300ms", [Cond.reducedMotion]: "86400s" } },
});

ViewTransition.make("accessLongList", {
  // @ts-expect-error -- an item of a list
  new: { animationName: Css.list(fade, fade), animationDuration: Css.list("200ms", "2s") },
});

// Round leftovers1: the delay's numbers are held as printed, as a run's are.
// @ts-expect-error -- .25s is 0.25s
ViewTransition.make("accessBareDelay", { group: { animationDelay: ".25s" } });

// @ts-expect-error -- 1e2ms is 100ms
ViewTransition.make("accessExpDelay", { group: { animationDelay: "1e2ms" } });

// @ts-expect-error -- +0s is 0s
ViewTransition.make("accessSignedDelay", { group: { animationDelay: "+0s" } });

// @ts-expect-error -- 0.10s is 0.1s
ViewTransition.make("accessPaddedDelay", { group: { animationDelay: "0.10s" } });

ViewTransition.make("accessEdge", { group: { animationDelay: "1s", animationDuration: "1000ms" } });

// --- A theme of a token that answers forced colors -------------------------------------------

// A theme of a token whose default is Forced.as keeps an answer: it is Forced.as too.
Token.theme(forcedInks, { line: Forced.as("#999999", "GrayText") });

// Keyframes of a shadow carry its color, as the run reads them: under a scheme and under forced
// colors they are refused as keyframes of a color are (scratchpad/verify-b2-rules check.out.txt).
const shadowFrames = Motion.keyframes(
  { to: { boxShadow: Css.shadow({ spread: "2px", color: "#0068d6" }) } },
  { reduced: "none" },
);

// @ts-expect-error -- keyframes of a shadow under the dark scheme
Motion.animations({
  rest: [run("none")],
  [Cond.dark]: [Motion.animate(shadowFrames, { duration: "1s" })],
});

// @ts-expect-error -- keyframes of a shadow under forced colors
Motion.animations({
  rest: [run("none")],
  [forced]: [Motion.animate(shadowFrames, { duration: "1s" })],
});

// Round c3: a hover card waits before it opens, so a pass of the pointer opens nothing.
Motion.transitions(Motion.fade("opacity", "150ms", "ease-out", { delay: "500ms" }));

// @ts-expect-error -- a negative delay starts it part way
Motion.fade("opacity", "150ms", "ease-out", { delay: "-100ms" });

// Round c3: Forced.as inside a scheme's pair or a text's shadow; the run refused each, naming a
// key of its own.
// @ts-expect-error -- a forced answer inside light-dark()
Css.lightDark(Forced.as("#171717", "CanvasText"), "#ededed");

// @ts-expect-error -- and inside a text's shadow
Css.textShadow({ y: "1px", color: Forced.as("#171717", "CanvasText") });
