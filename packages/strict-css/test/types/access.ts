// What a reader is owed, as the types hold it: each refused program under a `@ts-expect-error`,
// and the program that answers it beside it, which must compile. The sentences are compared in
// test/messages/errs.ts, and the run's refusals in test/access.test.ts.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Look from "../../src/Look.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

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

// --- Motion under reduced motion -----------------------------------------------------------------

// @ts-expect-error -- keyframes that move, with no answer
Look.make({ animationName: slide });

// @ts-expect-error -- an answer that moves too
Look.make({ animationName: { rest: slide, [reduced]: slide } });

// @ts-expect-error -- the answer of another branch: rest is not answered
Look.make({ animationName: { rest: slide, [Cond.and(Cond.hover, reduced)]: "none" } });

// @ts-expect-error -- one moving keyframes of a list
Look.make({ animationName: Css.list(fade, slide) });

// @ts-expect-error -- under a pseudo-element
Look.make({ "::before": { animationName: slide } });

// @ts-expect-error -- the answer at the top, where the moving keyframes are nested under hover
Look.make({ animationName: { rest: "none", [Cond.hover]: slide, [reduced]: "none" } });

Look.make({ animationName: { rest: slide, [reduced]: fade } });

Look.make({ animationName: { [Cond.not(reduced)]: slide } });

Look.make({ animationName: { rest: slide, [reduced]: "none" } });

Look.make({ animationName: { rest: Css.list(fade, slide), [reduced]: Css.list(fade, "none") } });

Look.make({ animationName: Css.list(fade, tint) });

Look.make({
  animationName: { rest: "none", [Cond.hover]: { rest: slide, [reduced]: "none" } },
});

// @ts-expect-error -- smooth scrolling, with no answer
Look.make({ scrollBehavior: "smooth" });

// @ts-expect-error -- an answer that is smooth too
Look.make({ scrollBehavior: { rest: "smooth", [reduced]: "smooth" } });

Look.make({ scrollBehavior: { [Cond.not(reduced)]: "smooth" } });

Look.make({ scrollBehavior: { rest: "smooth", [reduced]: "auto" } });

// --- Colors under forced colors ------------------------------------------------------------------

const tokens = Token.vars("accessTokens", {
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
  muted: "#666666",
});

// A token that answers forced colors says so in its type, and one whose default is such a
// token does too.
const follows = Token.vars("accessFollows", { ink: tokens.ink, muted: tokens.muted });

holds<Equal<(typeof tokens.ink)["~Answers"], "forced">>();

holds<Equal<(typeof follows.ink)["~Answers"], "forced">>();

holds<Equal<(typeof tokens.muted)["~Answers"], never>>();

holds<Equal<ReturnType<typeof Css.system<"Highlight">>, Css.System<"Highlight">>>();

// @ts-expect-error -- a hex color under forced colors
Surface.decor({ fill: { rest: "#ffffff", [forced]: "#000000" } });

// @ts-expect-error -- a token that does not answer forced colors
Look.make({ color: { rest: tokens.ink, [forced]: tokens.muted } });

// @ts-expect-error -- transparent where it is no background
Look.make({ outlineColor: { rest: "#000000", [forced]: "transparent" } });

Look.make({
  // @ts-expect-error -- nested under another condition
  color: { rest: "#000000", [forced]: { rest: Css.system("CanvasText"), [Cond.hover]: "#111111" } },
});

Surface.decor({ fill: { rest: "#ffffff", [forced]: Css.system("Canvas") } });

// Mark, SelectedItem and AccentColor with their texts keep one color in every palette.
// @ts-expect-error -- Mark under forced colors
Surface.decor({ fill: { rest: "#ffff00", [forced]: Css.system("Mark") } });

// @ts-expect-error -- AccentColor under forced colors
Surface.decor({ fill: { rest: "#0068d6", [forced]: Css.system("AccentColor") } });

// @ts-expect-error -- SelectedItemText under forced colors
Look.make({ color: { rest: "#000000", [forced]: Css.system("SelectedItemText") } });

Look.make({ color: { rest: "#000000", [forced]: Css.system("VisitedText") } });

Surface.decor({ fill: { rest: "#ffff00", [Cond.not(forced)]: Css.system("Mark") } });

Look.make({ color: { rest: tokens.muted, [forced]: tokens.ink } });

Look.make({ color: { rest: tokens.muted, [forced]: follows.ink } });

Look.make({ color: { rest: "#000000", [forced]: "currentColor" } });

Surface.decor({ fill: { rest: "#ffffff", [forced]: "transparent" } });

Look.make({ color: { rest: "#000000", [Cond.not(forced)]: "#111111" } });

// A wide keyword under forced-color-adjust none draws the parent's author colors in Chromium.
// @ts-expect-error -- inherit under forced colors
Look.make({ color: { rest: "#333333", [forced]: "inherit" } });

// @ts-expect-error -- initial there
Surface.decor({ fill: { rest: "#ffffff", [forced]: "initial" } });

// A default whose every branch but rest excludes forced colors is its rest there.
const unforced = Token.vars("accessUnforced", {
  canvas: { rest: Css.system("Canvas"), [Cond.not(forced)]: "#ffffff" },
});

holds<Equal<(typeof unforced.canvas)["~Answers"], "forced">>();

Surface.decor({ fill: { rest: "#ffffff", [forced]: unforced.canvas } });

// Every key of a color answers forced colors: the fill of text, its emphasis, a stop of SVG.
// @ts-expect-error -- the fill of text
Look.make({ WebkitTextFillColor: { rest: "#000000", [forced]: "#777777" } });

// @ts-expect-error -- the emphasis of text
Look.make({ textEmphasisColor: { rest: "#000000", [forced]: "#777777" } });

// @ts-expect-error -- a stop of a gradient of SVG
Look.make({ stopColor: { rest: "#000000", [forced]: "#777777" } });

// @ts-expect-error -- a scrollbar's colors
Look.make({ scrollbarColor: { rest: "auto", [forced]: Css.seq("#000000", "#ffffff") } });

Look.make({
  scrollbarColor: {
    rest: Css.seq("#000000", "#ffffff"),
    [forced]: Css.seq(Css.system("CanvasText"), Css.system("Canvas")),
  },
});

Look.make({ scrollbarColor: { rest: Css.seq("#000000", "#ffffff"), [forced]: "auto" } });

// A branch under forced colors and more contrast is under forced colors.
// @ts-expect-error -- a hex under forced colors and more contrast
Look.make({ color: { rest: "#000000", [Cond.and(forced, Cond.moreContrast)]: "#ff00aa" } });

// Forced colors paint the fill of text in the user's colors (test/built/forced.test.ts), so a
// fill outside a branch under them needs no answer.
Look.make({ WebkitTextFillColor: "#ffffff" });

Look.make({ WebkitTextFillColor: { rest: "#ffffff", [forced]: "currentColor" } });

Look.make({ WebkitTextFillColor: "currentColor" });

// The fill of text under forced colors is held as every other key of a color is.
// @ts-expect-error -- a hex under forced colors on the fill of text
Look.make({ WebkitTextFillColor: { rest: "currentColor", [forced]: "#123456" } });

// @ts-expect-error -- a named color there
Look.make({ WebkitTextFillColor: { rest: "currentColor", [forced]: Css.named("navy") } });

// @ts-expect-error -- transparent there, which is no background
Look.make({ WebkitTextFillColor: { rest: "currentColor", [forced]: "transparent" } });

// @ts-expect-error -- a token with no answer there
Look.make({ WebkitTextFillColor: { rest: "currentColor", [forced]: tokens.muted } });

Look.make({
  // @ts-expect-error -- under forced colors and more contrast
  WebkitTextFillColor: { rest: "currentColor", [Cond.and(forced, Cond.moreContrast)]: "#123456" },
});

Look.make({
  // @ts-expect-error -- under forced colors inside a branch of hover
  WebkitTextFillColor: {
    rest: "currentColor",
    [Cond.hover]: { rest: "currentColor", [forced]: "#123456" },
  },
});

// A shadow and a gradient under forced colors carry a color that ignores the user's.
Look.make({
  // @ts-expect-error -- a shadow of text
  textShadow: { rest: "none", [forced]: Css.textShadow({ y: "1px", color: "#111111" }) },
});

// @ts-expect-error -- a shadow of a box
Look.make({ boxShadow: { rest: "none", [forced]: Css.shadow({ y: "1px", color: "#111111" }) } });

Surface.decor({
  // @ts-expect-error -- a gradient
  image: { rest: "none", [forced]: Css.linearGradient("bottom", "#111111", "#222222") },
});

Look.make({ boxShadow: { rest: Css.shadow({ y: "1px", color: "#111111" }), [forced]: "none" } });

// A token's default under forced colors is held as a look's branch.
// @ts-expect-error -- a hex under forced colors in a default
Token.vars("accessHexForced", { ink: { rest: "#000000", [forced]: "#123456" } });

Token.vars("accessHexMore", {
  // @ts-expect-error -- and under forced colors and more contrast
  ink: {
    rest: "#171717",
    [forced]: Css.system("CanvasText"),
    [Cond.and(forced, Cond.moreContrast)]: "#ff00aa",
  },
});

// A token that is a system color, or currentColor, everywhere answers forced colors.
const own = Token.vars("accessOwn", { canvas: Css.system("Canvas"), ink: "currentColor" });

holds<Equal<(typeof own.canvas)["~Answers"], "forced">>();

holds<Equal<(typeof own.ink)["~Answers"], "forced">>();

Surface.decor({ fill: { rest: "#ffffff", [forced]: own.canvas } });

// Css.when under forced colors is held as a branch is.
// @ts-expect-error -- a hex under forced colors in Css.when
Look.make({ color: Css.when([[Cond.forcedColors, "#000000"]], "#ffffff") });

Look.make({ color: Css.when([[Cond.forcedColors, Css.system("CanvasText")]], "#ffffff") });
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
  opacity: {
    rest: 0,
    [pointed]: 1,
    [Cond.within(row, Cond.focusWithin)]: 1,
    [Cond.not(Cond.hoverable)]: 1,
  },
});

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

Look.make({
  // @ts-expect-error -- the fill of text drawn transparent
  WebkitTextFillColor: {
    rest: "transparent",
    [pointed]: "currentColor",
    [forced]: "currentColor",
  },
});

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

// A mark's hover is answered by the element's own focus, but where it takes no focus.
Look.make({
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

// Hidden where the device can hover: the focus answer alone is asked.
Look.make({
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

// A focus of any kind shows it to a keyboard.
Look.make({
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

// @ts-expect-error -- keyframes of a value that carries a color, by the system's scheme
Look.make({ animationName: { rest: "none", [Cond.dark]: glow } });

// @ts-expect-error -- a list of keyframes with one of a color, under forced colors
Look.make({ animationName: { rest: "none", [forced]: Css.list(fade, tint) } });

Look.make({ animationName: { rest: tint, [forced]: "none" } });

Look.make({ animationName: { rest: "none", [Cond.dark]: fade } });

// Keyframes of the fill of text, which forced colors paint in the user's colors.
Look.make({ animationName: fill });

Look.make({ animationName: { rest: fill, [forced]: "none" } });

Look.make({ animationName: { rest: "none", [Cond.not(forced)]: fill } });

// --- A view transition -----------------------------------------------------------------------------

ViewTransition.make("accessHero", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
  // @ts-expect-error -- keyframes that move, with no answer under reduced motion
  old: { animationName: slide },
});

ViewTransition.make("accessFade", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
  old: { animationName: fade },
});

// --- A theme of a token that answers forced colors -------------------------------------------

// @ts-expect-error -- a value with no answer
Token.theme(tokens, { ink: "#ff00aa" });

// @ts-expect-error -- a token with no answer
Token.theme(tokens, { ink: tokens.muted });

Token.theme(tokens, { ink: { rest: "#ff00aa", [forced]: Css.system("Highlight") } });

Token.theme(tokens, { ink: follows.ink });

// A token whose default has no answer takes any value.
Token.theme(tokens, { muted: "#ff00aa" });

Token.theme(tokens, {
  // @ts-expect-error -- a value under forced colors and more contrast that is no system color
  ink: {
    rest: "#ff00aa",
    [forced]: Css.system("Highlight"),
    [Cond.and(forced, Cond.moreContrast)]: "#ff00aa",
  },
});

// @ts-expect-error -- a theme of a token with no answer gives none under forced colors either
Token.theme(tokens, { muted: { rest: "#ff00aa", [forced]: "#ffeeff" } });

// Keyframes of a shadow carry its color, as the run reads them: under a scheme and under forced
// colors they are refused as keyframes of a color are (scratchpad/verify-b2-rules check.out.txt).
const shadowFrames = Look.keyframes({
  to: { boxShadow: Css.shadow({ spread: "2px", color: "#0068d6" }) },
});

Look.make({
  animationName: {
    rest: "none",
    // @ts-expect-error -- keyframes of a shadow under the dark scheme
    [Cond.dark]: { rest: shadowFrames, [Cond.reducedMotion]: "none" },
  },
  animationDuration: "1s",
});

Look.make({
  animationName: {
    rest: "none",
    // @ts-expect-error -- keyframes of a shadow under forced colors
    [Cond.forcedColors]: { rest: shadowFrames, [Cond.reducedMotion]: "none" },
  },
  animationDuration: "1s",
});
