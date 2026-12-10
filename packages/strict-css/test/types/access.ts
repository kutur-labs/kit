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
import * as ViewTransition from "../../src/ViewTransition.ts";

const row = Cond.mark("accessRow");

const slide = Look.keyframes({ from: { translate: "0px" }, to: { translate: "8px" } });

const fade = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const tint = Look.keyframes({ from: { color: "#000000" }, to: { color: "#ffffff" } });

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
Look.make({ animationName: slide });

// @ts-expect-error -- an answer written by hand
Look.make({ animationName: { rest: slide, [reduced]: fade } });

// @ts-expect-error -- and its negation
Look.make({ animationName: { [Cond.not(reduced)]: slide } });

// @ts-expect-error -- one moving keyframes of a list: a list carries no answer
Look.make({ animationName: Css.list(fade, slide) });

// @ts-expect-error -- under a pseudo-element
Look.make({ "::before": { animationName: slide } });

// @ts-expect-error -- the answer nested under another branch, by hand
Look.make({ animationName: { rest: "none", [Cond.hover]: { rest: slide, [reduced]: "none" } } });

const slid = Motion.keyframes(slide, { reduced: fade });

Look.make({ animationName: slid });

Look.make({
  animationName: { rest: "none", [Cond.hover]: Motion.keyframes(slide, { reduced: "none" }) },
});

Look.make({ "::before": { animationName: slid } });

Look.make({ animationName: Css.list(fade, tint) });

// Still keyframes take no answer, and may be given one.
Look.make({ animationName: fade });

Look.make({ animationName: Motion.keyframes(fade, { reduced: "none" }) });

// @ts-expect-error -- keyframes that move ask for their answer
Motion.keyframes(slide, {});

// @ts-expect-error -- an answer that moves too
Motion.keyframes(slide, { reduced: slide });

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

Motion.move("translate", "0s");

Look.make({
  "::details-content": Motion.transitions(
    Motion.move("blockSize", Motion.calmed("200ms")),
    Motion.fade("opacity", "200ms"),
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

// X3: text under forced colors is a surface's pair.
Surface.own({
  name: "accessPair",
  fill: "#e6f0fb",
  ink: "#171717",
  forced: Forced.pair("highlight"),
});

Surface.own({
  name: "accessPairs",
  fill: "#0068d6",
  ink: "#ffffff",
  forced: { rest: Forced.pair("highlight"), [Cond.disabled]: Forced.pair("inactive") },
});

// @ts-expect-error -- a role the table does not have
Forced.pair("mark");

// --- An element shown under the pointer ----------------------------------------------------------

const pointed = Cond.and(Cond.within(row, Cond.hover), Cond.hoverable);

// @ts-expect-error -- shown under the pointer alone
Look.make({ opacity: { rest: 0, [pointed]: 1 } });

// @ts-expect-error -- and under focus, not where a device cannot hover
Look.make({ opacity: { rest: 0, [pointed]: 1, [Cond.within(row, Cond.focusWithin)]: 1 } });

Look.make({
  // @ts-expect-error -- under a focus of another element than the one hovered
  visibility: {
    rest: "hidden",
    [pointed]: "visible",
    [Cond.focusWithin]: "visible",
    [Cond.not(Cond.hoverable)]: "visible",
  },
});

// @ts-expect-error -- the element's own hover
Look.make({ display: { rest: "none", [Cond.and(Cond.hover, Cond.hoverable)]: "block" } });

Look.make({
  // @ts-expect-error -- answered by hand: hiding by the pointer is Reveal.onHover's
  opacity: {
    rest: 0,
    [pointed]: 1,
    [Cond.within(row, Cond.focusWithin)]: 1,
    [Cond.not(Cond.hoverable)]: 1,
  },
});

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

Look.make({
  // @ts-expect-error -- hidden from the pointer and shown under its own hover: never shown
  display: {
    rest: "none",
    [Cond.and(Cond.hover, Cond.hoverable)]: "block",
    [Cond.focusVisible]: "block",
    [Cond.not(Cond.hoverable)]: "block",
  },
});

Look.make({
  // @ts-expect-error -- answered by hand
  display: {
    rest: "none",
    [pointed]: "block",
    [Cond.within(row, Cond.focusWithin)]: "block",
    [Cond.not(Cond.hoverable)]: "block",
  },
});

// @ts-expect-error -- a size of 0 in another unit hides it too
Look.make({ maxBlockSize: { rest: "0rem", [pointed]: "none" } });

// @ts-expect-error -- "none" is no hidden size: a maximum of none shows it
Look.make({ maxBlockSize: { rest: "0px", [pointed]: "none" } });

// @ts-expect-error -- an opacity below 0.1 is one no reader sees
Look.make({ opacity: { rest: 0.01, [pointed]: 1 } });

// @ts-expect-error -- 0% is 0
Look.make({ opacity: { rest: "0%", [pointed]: 1 } });

// @ts-expect-error -- scaled to nothing
Look.make({ scale: { rest: 0, [pointed]: 1 } });

// @ts-expect-error -- a size of 0 across
Look.make({ maxInlineSize: { rest: "0px", [pointed]: "none" } });

// @ts-expect-error -- its content skipped
Look.make({ contentVisibility: { rest: "hidden", [pointed]: "visible" } });

// A token hides it where a value of its default does.
const nums = Token.consts("accessNums", { zero: 0, one: 1, none: "0px", wide: "1px" });

const numsFollow = Token.consts("accessNumsFollow", { zero: nums.zero });

// @ts-expect-error -- a token whose default is 0
Look.make({ opacity: { rest: nums.zero, [pointed]: nums.one } });

// @ts-expect-error -- a token whose default is such a token
Look.make({ opacity: { rest: numsFollow.zero, [pointed]: 1 } });

// @ts-expect-error -- a size from a token whose default is 0px
Look.make({ blockSize: { rest: nums.none, [pointed]: "auto" } });

// S4: a look's opacity is a number: a token of one is refused, and a decor takes it.
// @ts-expect-error -- an opacity read through a token
Look.make({ opacity: { rest: nums.one, [pointed]: 0.5 } });

Surface.decor({ opacity: { rest: nums.one, [pointed]: 0.5 } });

Look.make({ blockSize: { rest: nums.wide, [pointed]: "auto" } });

// @ts-expect-error -- scaled to nothing across
Look.make({ scale: { rest: Css.factors(0, 1), [pointed]: 1 } });

// @ts-expect-error -- scaled to nothing down
Look.make({ scale: { rest: Css.factors(1, 0), [pointed]: 1 } });

Look.make({ scale: { rest: Css.factors(0.5, 1), [pointed]: 1 } });

// @ts-expect-error -- text drawn transparent
Look.make({ color: { rest: "transparent", [pointed]: "#171717" } });

// @ts-expect-error -- the fill of text drawn transparent
Look.make({ WebkitTextFillColor: { rest: "transparent", [pointed]: "currentColor" } });

Look.make({ color: { rest: "#171717", [pointed]: "#000000" } });

// Text in a color of an alpha below 0.1 is unseen after a keyboard's Tab in every engine.
const inks = Token.vars("accessInks", {
  clear: "#00000000",
  faded: Css.alpha("#000000", 0),
  solid: "#000000",
});

// @ts-expect-error -- a hex of an alpha digit of 0
Look.make({ color: { rest: "#0000", [pointed]: "#000000" } });

// @ts-expect-error -- and of 1, 17 of 255
Look.make({ color: { rest: "#0001", [pointed]: "#000000" } });

// @ts-expect-error -- an alpha pair of 00
Look.make({ color: { rest: "#00000000", [pointed]: "#000000" } });

// @ts-expect-error -- and of 19, 25 of 255
Look.make({ color: { rest: "#00000019", [pointed]: "#000000" } });

// @ts-expect-error -- a channel constructor given an alpha of 0
Look.make({ color: { rest: Css.rgb(0, 0, 0, 0), [pointed]: "#000000" } });

// @ts-expect-error -- and of 0.05
Look.make({ color: { rest: Css.hsl(0, 0, 0, 0.05), [pointed]: "#000000" } });

// @ts-expect-error -- Css.alpha of 0
Look.make({ color: { rest: Css.alpha("#000000", 0), [pointed]: "#000000" } });

// @ts-expect-error -- Css.alpha of 0 of a token
Look.make({ color: { rest: Css.alpha(inks.solid, 0), [pointed]: "#000000" } });

// @ts-expect-error -- a token whose default is a clear hex
Look.make({ color: { rest: inks.clear, [pointed]: "#000000" } });

// @ts-expect-error -- a token whose default is Css.alpha of 0
Look.make({ color: { rest: inks.faded, [pointed]: "#000000" } });

// @ts-expect-error -- the fill of text in a clear hex
Look.make({ WebkitTextFillColor: { rest: "#ffffff00", [pointed]: "#ffffff" } });

Look.make({ color: { rest: "#0002", [pointed]: "#000000" } });

Look.make({ color: { rest: "#0000001a", [pointed]: "#000000" } });

Look.make({ color: { rest: Css.rgb(0, 0, 0, 0.1), [pointed]: "#000000" } });

Look.make({ color: { rest: Css.alpha("#000000", 0.1), [pointed]: "#000000" } });

Surface.decor({ fill: { rest: "#0000", [pointed]: "#000000" } });

// Each value Css.when chooses among, and a token whose default is such a Css.when.
const chosen = Token.vars("accessChosen", { o: Css.when([[Cond.hoverable, 0]], 1) });

// @ts-expect-error -- Css.when that chooses 0
Look.make({ opacity: { rest: Css.when([[Cond.hoverable, 0]], 1), [pointed]: 1 } });

// @ts-expect-error -- a token whose default is that
Look.make({ opacity: { rest: chosen.o, [pointed]: 1 } });

Look.make({
  // @ts-expect-error -- Css.when that chooses a clear color
  color: {
    rest: Css.when([[Cond.minWidth("40rem"), Css.rgb(0, 0, 0, 0)]], "#000000"),
    [pointed]: "#000000",
  },
});

// @ts-expect-error -- an opacity by Css.when
Look.make({ opacity: { rest: Css.when([[Cond.hoverable, 0.5]], 1), [pointed]: 1 } });

Surface.decor({ opacity: { rest: Css.when([[Cond.hoverable, 0.5]], 1), [pointed]: 1 } });

// A scale of a factor that is a token of 0.
const factor = Token.vars("accessFactor", { zero: 0, half: 0.5 });

// @ts-expect-error -- a factor from a token of 0
Look.make({ scale: { rest: Css.factors(factor.zero, 1), [pointed]: 1 } });

Look.make({ scale: { rest: Css.factors(factor.half, 1), [pointed]: 1 } });

// Every hand-written reveal is refused, an answered one too.
Look.make({
  // @ts-expect-error -- a mark's hover answered by the element's own focus, by hand
  opacity: { rest: 0, [pointed]: 1, [Cond.focusVisible]: 1, [Cond.not(Cond.hoverable)]: 1 },
});

Look.make({
  // @ts-expect-error -- hidden from focus by visibility
  visibility: {
    rest: "hidden",
    [pointed]: "visible",
    [Cond.focusVisible]: "visible",
    [Cond.not(Cond.hoverable)]: "visible",
  },
});

Look.make({
  // @ts-expect-error -- hidden where the device can hover, answered by hand
  opacity: { rest: 1, [Cond.hoverable]: { rest: 0, [Cond.hover]: 1, [Cond.focusWithin]: 1 } },
});

// @ts-expect-error -- and with no focus answer
Look.make({ opacity: { rest: 1, [Cond.hoverable]: { rest: 0, [Cond.hover]: 1 } } });

Look.make({
  // @ts-expect-error -- hidden in a branch that is no rest
  opacity: { rest: 1, [Cond.minWidth("40rem")]: { rest: 0, [pointed]: 1 } },
});

Look.make({
  // @ts-expect-error -- the answers hold in print alone, not where it is hidden
  opacity: {
    rest: 0,
    [Cond.and(Cond.hover, Cond.hoverable)]: 1,
    [Cond.and(Cond.focusVisible, Cond.print)]: 1,
    [Cond.and(Cond.not(Cond.hoverable), Cond.print)]: 1,
  },
});

Look.make({
  // @ts-expect-error -- answered by hand under a page's condition
  opacity: {
    rest: 1,
    [Cond.minWidth("40rem")]: {
      rest: 0,
      [pointed]: 1,
      [Cond.within(row, Cond.focusWithin)]: 1,
      [Cond.not(Cond.hoverable)]: 1,
    },
  },
});

Look.make({
  // @ts-expect-error -- a focus of any kind, by hand
  opacity: {
    rest: 0,
    [Cond.and(Cond.hover, Cond.hoverable)]: 1,
    [Cond.focus]: 1,
    [Cond.not(Cond.hoverable)]: 1,
  },
});

// An opacity of 0.1 is one a reader sees, and a maximum of none hides nothing.
Look.make({ opacity: { rest: 0.1, [pointed]: 1 } });

Look.make({ maxBlockSize: { rest: "none", [pointed]: "20rem" } });

// Shown at rest, dimmed under the pointer: nothing is hidden.
Look.make({ opacity: { rest: 1, [Cond.and(Cond.hover, Cond.hoverable)]: 0.5 } });

// @ts-expect-error -- hidden under the pointer is hiding by it too
Look.make({ opacity: { rest: 1, [Cond.and(Cond.hover, Cond.hoverable)]: 0 } });

// --- Text that zoom doubles ----------------------------------------------------------------------

// @ts-expect-error -- a size of the viewport alone
Look.make({ fontSize: "4vw" });

// @ts-expect-error -- a size of a container alone, in a branch
Look.make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: "3cqi" } });

// @ts-expect-error -- a calculation of the viewport alone
Look.make({ fontSize: Css.times("4vw", 1) });

// @ts-expect-error -- a rem term of 0 scales nothing
Look.make({ fontSize: Css.plus("0rem", "4vw") });

// @ts-expect-error -- the largest of two of the viewport
Look.make({ fontSize: Css.max("4vw", "2vh") });

// @ts-expect-error -- clamped between sizes of the viewport
Look.make({ fontSize: Css.clamp("1vw", "4vw", "8vw") });

// @ts-expect-error -- rounded to a step: the step is no term
Look.make({ fontSize: Css.round("4vw", "1px") });

// @ts-expect-error -- a mix of two of the viewport
Look.make({ fontSize: Css.calcMix("4vw", 50, "5vw") });

// @ts-expect-error -- random between two of the viewport
Look.make({ fontSize: Css.random("2vw", "4vw") });

// @ts-expect-error -- in a branch
Look.make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: Css.abs("4vw") } });

// @ts-expect-error -- one value Css.when chooses
Look.make({ fontSize: Css.when([[Cond.minWidth("40rem"), "4vw"]], "1rem") });

const sizes = Token.consts("accessSizes", {
  big: "5vw",
  wide: { rest: "1rem", [Cond.minWidth("40rem")]: "4vw" },
  body: "1rem",
});

// @ts-expect-error -- a token whose default is of the viewport alone
Look.make({ fontSize: sizes.big });

// @ts-expect-error -- a token one branch of whose default is
Look.make({ fontSize: sizes.wide });

Look.make({ fontSize: sizes.body });

Look.make({ fontSize: Css.plus(sizes.body, "1vw") });

Look.make({ fontSize: Css.plus("1rem", "1vw") });

// A value held between ends that scale grows with zoom, but the value can be the one chosen.
// @ts-expect-error -- clamp() of a value of the viewport between rems
Look.make({ fontSize: Css.clamp("1rem", "4vw", "1.1rem") });

// A text size min() can choose of the viewport alone stays as it is once it is the least.
// @ts-expect-error -- min() of a rem and a length of the viewport
Look.make({ fontSize: Css.min("1rem", "4vw") });

// @ts-expect-error -- clamp() whose least end does not scale, and whose value can be chosen
Look.make({ fontSize: Css.clamp("0px", "4vw", "3rem") });

// clamp() of a least end of the viewport is max() of it and a rem, which a wide window chooses.
// @ts-expect-error -- clamp() of a least end of the viewport
Look.make({ fontSize: Css.clamp("4vw", "1rem", "3rem") });

// @ts-expect-error -- random() can draw its least end
Look.make({ fontSize: Css.random("4vw", "3rem") });

// Every engine draws it at 102.4 device pixels at 100%, 200% and 500% zoom in a 2560px window.
// @ts-expect-error -- max() of a rem and a length of the viewport
Look.make({ fontSize: Css.max("1rem", "4vw") });

Look.make({ fontSize: Css.max("1rem", Css.plus("1rem", "1vw")) });

// A scaling term subtracted shrinks with zoom: 4.8 device pixels at 100% in a 320px window, 0 at
// 200%.
// @ts-expect-error -- a rem subtracted from a length of the viewport
Look.make({ fontSize: Css.minus("4vw", "0.5rem") });

// @ts-expect-error -- a negative rem
Look.make({ fontSize: Css.plus("4vw", "-0.5rem") });

// @ts-expect-error -- a rem multiplied by a negative number
Look.make({ fontSize: Css.plus("4vw", Css.times("1rem", -0.5)) });

// @ts-expect-error -- divided by one
Look.make({ fontSize: Css.plus("4vw", Css.over("1rem", -2)) });

// @ts-expect-error -- 16px less 1rem, which is no term
Look.make({ fontSize: Css.minus(Css.plus("4vw", "16px"), "1rem") });

// @ts-expect-error -- multiplied by a number whose sign is not known
Look.make({ fontSize: Css.plus("4vw", Css.times("1rem", Css.siblingIndex)) });

// @ts-expect-error -- a token whose default subtracts it
Look.make({ fontSize: Token.consts("accessLess", { less: Css.minus("4vw", "0.5rem") }).less });

Look.make({ fontSize: Css.minus("2rem", "1vw") });

Look.make({ fontSize: Css.plus("1rem", Css.times("1vw", -1)) });

Look.make({ fontSize: Css.min("3rem", Css.plus("1rem", "4vw")) });

// A term below 1 scales, printed with no leading 0 or not.
Look.make({ fontSize: Css.plus("1vw", "0.875rem") });

Look.make({ fontSize: Css.plus("0.5em", "2vw") });

// A term that draws 0 whatever zoom is, is no term that scales.
// @ts-expect-error -- a rem multiplied by 0
Look.make({ fontSize: Css.plus(Css.times("1rem", 0), "4vw") });

// @ts-expect-error -- a difference of two equal terms
Look.make({ fontSize: Css.plus(Css.minus("1rem", "1rem"), "4vw") });

// @ts-expect-error -- a sum of a term and its negation
Look.make({ fontSize: Css.plus(Css.plus("1rem", "-1rem"), "4vw") });

// @ts-expect-error -- a length of the viewport multiplied by a number is one still
Look.make({ fontSize: Css.times("0.5vw", 8) });

// A call of a custom function is what its arguments and its result are together.
const passes = CustomFunction.make({ s: "length" }, "length", (p) => p.s);

// @ts-expect-error -- a call given a length of the viewport alone
Look.make({ fontSize: CustomFunction.call(passes, { s: "4vw" }) });

Look.make({ fontSize: CustomFunction.call(passes, { s: Css.plus("1rem", "4vw") }) });

const grows = CustomFunction.make({ s: "length" }, "length", (p) => Css.plus(p.s, "1rem"));

Look.make({ fontSize: CustomFunction.call(grows, { s: "4vw" }) });

Look.make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: "1.25rem" } });

const type = Token.vars("accessType", { size: "1rem", fluid: "4vw" });

// @ts-expect-error -- a theme takes a token that zooms to a size that does not
Token.theme(type, { size: "4vw" });

Token.theme(type, { size: Css.plus("1rem", "1vw") });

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

Look.make({
  maskImage: {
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
Look.keyframes({ from: { content: Css.str("") }, to: { content: Css.str("New") } });

Look.keyframes({ from: { content: Css.str("") }, to: { content: "none" } });

// @ts-expect-error -- a text size zoom does not double, in a frame
Look.keyframes({ from: { fontSize: "1rem" }, to: { fontSize: "4vw" } });

Look.keyframes({ from: { fontSize: "1rem" }, to: { fontSize: Css.plus("1rem", "4vw") } });

const fill = Look.keyframes({
  from: { WebkitTextFillColor: "#000000" },
  to: { WebkitTextFillColor: "#ffffff" },
});

const glow = Look.keyframes({
  from: { boxShadow: Css.shadow({ spread: "1px", color: "#000000" }) },
  to: { boxShadow: Css.shadow({ spread: "2px", color: "#000000" }) },
});

// @ts-expect-error -- keyframes of a color by the system's scheme
Look.make({ animationName: { rest: "none", [Cond.dark]: tint } });

// @ts-expect-error -- and by its negation
Look.make({ animationName: { rest: "none", [Cond.not(Cond.dark)]: tint } });

// @ts-expect-error -- keyframes of a color under forced colors
Look.make({ animationName: { rest: "none", [forced]: tint } });

// @ts-expect-error -- none under forced colors is a branch of them too
Look.make({ animationName: { rest: tint, [forced]: "none" } });

// @ts-expect-error -- keyframes of a value that carries a color, by the system's scheme
Look.make({ animationName: { rest: "none", [Cond.dark]: glow } });

// @ts-expect-error -- a list of keyframes with one of a color, under forced colors
Look.make({ animationName: { rest: "none", [forced]: Css.list(fade, tint) } });

Look.make({ animationName: { rest: "none", [Cond.dark]: fade } });

// Keyframes of the fill of text, which forced colors paint in the user's colors.
Look.make({ animationName: fill });

// --- A view transition -----------------------------------------------------------------------------

// M4: the stylesheet stops every group under reduced motion, so a transition asks no group.
ViewTransition.make("accessHero", {
  // @ts-expect-error -- keyframes that move, with no answer under reduced motion
  old: { animationName: slide },
});

ViewTransition.make("accessHand", {
  // @ts-expect-error -- an answer by hand
  old: { animationName: { rest: slide, [Cond.reducedMotion]: "none" } },
});

ViewTransition.make("accessFade", { old: { animationName: fade } });

ViewTransition.make("accessSlide", { new: { animationName: slid } });

// --- A theme of a token that answers forced colors -------------------------------------------

// A theme of a token whose default is Forced.as keeps an answer: it is Forced.as too.
Token.theme(forcedInks, { line: Forced.as("#999999", "GrayText") });

// Keyframes of a shadow carry its color, as the run reads them: under a scheme and under forced
// colors they are refused as keyframes of a color are (scratchpad/verify-b2-rules check.out.txt).
const shadowFrames = Look.keyframes({
  to: { boxShadow: Css.shadow({ spread: "2px", color: "#0068d6" }) },
});

Look.make({
  animationName: {
    rest: "none",
    // @ts-expect-error -- keyframes of a shadow under the dark scheme
    [Cond.dark]: shadowFrames,
  },
  animationDuration: "1s",
});

Look.make({
  animationName: {
    rest: "none",
    // @ts-expect-error -- keyframes of a shadow under forced colors
    [Cond.forcedColors]: shadowFrames,
  },
  animationDuration: "1s",
});
