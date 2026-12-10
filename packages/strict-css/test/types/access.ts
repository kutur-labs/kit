// What a reader is owed, as the types hold it: each refused program under a `@ts-expect-error`,
// and the program that answers it beside it, which must compile. The sentences are compared in
// test/messages/errs.ts, and the run's refusals in test/access.test.ts.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Token from "../../src/Token.ts";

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

// A counter alone, and a marker's own text, which an alt cannot hold.
Css.content([Css.counter(Css.ident("step"))]);

Look.make({ "::marker": { content: Css.str("–") } });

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
Look.make({ backgroundColor: { rest: "#ffffff", [forced]: "#000000" } });

// @ts-expect-error -- a token that does not answer forced colors
Look.make({ color: { rest: tokens.ink, [forced]: tokens.muted } });

// @ts-expect-error -- transparent where it is no background
Look.make({ outlineColor: { rest: "#000000", [forced]: "transparent" } });

Look.make({
  // @ts-expect-error -- nested under another condition
  color: { rest: "#000000", [forced]: { rest: Css.system("CanvasText"), [Cond.hover]: "#111111" } },
});

Look.make({ backgroundColor: { rest: "#ffffff", [forced]: Css.system("Canvas") } });

Look.make({ color: { rest: tokens.muted, [forced]: tokens.ink } });

Look.make({ color: { rest: tokens.muted, [forced]: follows.ink } });

Look.make({ color: { rest: "#000000", [forced]: "currentColor" } });

Look.make({ backgroundColor: { rest: "#ffffff", [forced]: "transparent" } });

Look.make({ color: { rest: "#000000", [Cond.not(forced)]: "#111111" } });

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
  display: {
    rest: "none",
    [Cond.and(Cond.hover, Cond.hoverable)]: "block",
    [Cond.focusVisible]: "block",
    [Cond.not(Cond.hoverable)]: "block",
  },
});

// Shown at rest, dimmed under the pointer: nothing is hidden.
Look.make({ opacity: { rest: 1, [Cond.and(Cond.hover, Cond.hoverable)]: 0.5 } });

// --- Text that zoom doubles ----------------------------------------------------------------------

// @ts-expect-error -- a size of the viewport alone
Look.make({ fontSize: "4vw" });

// @ts-expect-error -- a size of a container alone, in a branch
Look.make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: "3cqi" } });

Look.make({ fontSize: Css.plus("1rem", "1vw") });

Look.make({ fontSize: { rest: "1rem", [Cond.minWidth("40rem")]: "1.25rem" } });

// --- A theme of a token that answers forced colors -------------------------------------------

// @ts-expect-error -- a value with no answer
Token.theme(tokens, { ink: "#ff00aa" });

// @ts-expect-error -- a token with no answer
Token.theme(tokens, { ink: tokens.muted });

Token.theme(tokens, { ink: { rest: "#ff00aa", [forced]: Css.system("Highlight") } });

Token.theme(tokens, { ink: follows.ink });

// A token whose default has no answer takes any value.
Token.theme(tokens, { muted: "#ff00aa" });
