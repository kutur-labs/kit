// What the types reject of values, keys, conditions and tokens. Each `@ts-expect-error` is a
// claim of the README: the typecheck fails if its line starts compiling. The lines without one
// are the same call written correctly.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Token from "../../src/Token.ts";
import { stack } from "../fixtures/button.css.ts";
import * as Kit from "../fixtures/facts.ts";
import { corners, palette } from "../fixtures/tokens.css.ts";

const placed = Kit.Popover.popup.vars;

// --- Values ----------------------------------------------------------------------------------

Look.make({ color: "#ff0000", paddingInline: "0.5rem", transitionDuration: "200ms" });

// @ts-expect-error a color name is no value: a color is a hex, a token or a composed value
Look.make({ color: "red" });

// @ts-expect-error text of another kind
Look.make({ color: "1rem" });

// @ts-expect-error a length has a unit (0 alone is taken)
Look.make({ paddingInline: 8 });

// @ts-expect-error a unit the table lacks
Look.make({ paddingInline: "8pt" });

// @ts-expect-error a time is no length
Look.make({ transitionDuration: "2px" });

// @ts-expect-error an unknown keyword
Look.make({ display: "flexx" });

// @ts-expect-error `!important` is no value
Look.make({ display: "none !important" });

// @ts-expect-error a token of another kind
Look.make({ color: corners.radius });

// @ts-expect-error a composed value of another kind
Look.make({ inlineSize: Css.mix("#fff", 50, "#000") });

// @ts-expect-error a variable effect/ui/kit writes is of its kind
Look.make({ color: placed.anchorWidth });

// @ts-expect-error an animation is keyframes, never a name
Look.make({ animationName: "spin" });

// --- Keys ------------------------------------------------------------------------------------

// @ts-expect-error a shorthand: its value type is the sentence that says what to write
Look.make({ padding: "1rem" });

// @ts-expect-error a physical side
Look.make({ left: 0 });

// @ts-expect-error a key that is no property
Look.make({ colour: "#fff" });

// @ts-expect-error a selector is no key
Look.make({ "& > *": { color: "#fff" } });

// --- Cascades --------------------------------------------------------------------------------

Look.make({ color: [palette.fg, Cond.hover(palette.accent)] });

// @ts-expect-error a step is held as the value at rest is
Look.make({ color: [palette.fg, Cond.hover("1rem")] });

// Steps alone: nothing is set at rest.
Look.make({ color: [Cond.hover(palette.fg)] });

// @ts-expect-error the value at rest is the first of its cascade
Look.make({ color: [Cond.hover(palette.fg), palette.accent] });

// --- Constructors ----------------------------------------------------------------------------

Css.plus("1px", "2rem");

Css.times("1px", 2);

// @ts-expect-error sums are of one kind
Css.plus("1px", "1ms");

// @ts-expect-error a product is of a measure
Css.times("#fff", 2);

// --- Keyframes and scales --------------------------------------------------------------------

Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

// @ts-expect-error keyframes hold declarations
Look.keyframes({ from: { color: "red" } });

// @ts-expect-error a frame holds values, not cascades
Look.keyframes({ from: { opacity: [0, Cond.hover(1)] } });

// @ts-expect-error a look of a scale is held as a look is
Look.each(["a"], () => ({ color: "red" }));

// @ts-expect-error a wrong value in the mapper of a scale
Look.each([1, 2], (step) => ({ rowGap: step }));

/** A scale's looks are typed by name, with no cast. */
export const second: Look.Look<"display" | "rowGap"> = stack[2];

// @ts-expect-error a scale has the names it was given and no other
export type Fifth = (typeof stack)[5];

// --- Tokens ----------------------------------------------------------------------------------

Token.vars("z", {
  a: [1, Cond.all(Cond.reducedMotion, Cond.forcedColors)(0), Cond.minWidth(40)(2)],
});

// @ts-expect-error a token's default is a value
Token.vars("x", { a: "red" });

// @ts-expect-error a token's default takes conditions of the page, never an element's state
Token.vars("x", { a: ["#fff", Cond.hover("#000")] });

// @ts-expect-error nor an element's state joined to a condition of the page
Token.vars("z", { a: [1, Cond.all(Cond.reducedMotion, Cond.hover)(0)] });

// @ts-expect-error a default's steps are of its kind
Token.vars("x", { a: ["#fff", Cond.forcedColors("1rem")] });

// @ts-expect-error a token's default reads no fact of a part
Token.vars("y", { width: placed.anchorWidth });

// @ts-expect-error a theme sets a token with a value of the token's kind
Token.theme(palette, { accent: "1rem" });

// @ts-expect-error a theme sets no token its group lacks
Token.theme(palette, { brand: "#000" });

// --- Conditions ------------------------------------------------------------------------------

Cond.supports("cornerShape", "squircle");

Cond.has(Cond.focusVisible);

// @ts-expect-error supports takes the property's own values
Cond.supports("cornerShape", "squirkle");

// @ts-expect-error has takes a condition that reads no state of a part
Cond.has(Cond.state("open"));

// A query of the page has its opposite, and stays a condition of the page.
Token.vars("typesMotion", { scale: [0, Cond.not(Cond.reducedMotion)(1)] });

// @ts-expect-error the opposite of a condition of the element is one too, which no default takes
Token.vars("typesHover", { scale: [0, Cond.not(Cond.hover)(1)] });

Cond.supports("animationTimeline", Css.scroll());

// @ts-expect-error supports takes a value of the property's own kind
Cond.supports("animationTimeline", Css.superellipse(2));

// @ts-expect-error a mark is beside the element in a condition that reads no state of a part
Cond.mark("typesRow").beside(Cond.state("open"));

// --- Values of more than one part ------------------------------------------------------------

Look.make({
  transitionProperty: Css.props("backgroundColor", "width", "left"),
  transitionDuration: Css.durations("0s", "100ms", "0s"),
  translate: Css.xy("-50%", "-50%"),
  clipPath: Css.inset(0, "100%", 0, 0),
  maskImage: Css.linearGradient("right", ["#000", "1px"], "transparent"),
  gridTemplateColumns: Css.tracks(["auto", Css.minmax(0, "1fr")]),
  cornerShape: Css.superellipse(1.5),
  minBlockSize: Css.round(Css.times("2rem", 0.875), "2px"),
});

// A value made of text alone reads no fact of a part, so a token's default takes it.
Token.vars("typesLayers", { edge: Css.shadow({ color: "#0000" }) });

// @ts-expect-error a duration for each property is a list of times
Css.durations("0s", "1px");

// @ts-expect-error an animation has one duration
Look.make({ animationDuration: Css.durations("0s", "100ms") });

// @ts-expect-error a pair is no length
Look.make({ inlineSize: Css.xy("1px", "2px") });

// @ts-expect-error a shape is made with Css.inset, never written as text
Look.make({ clipPath: "inset(0)" });

// @ts-expect-error a transition names a key of a look or a physical side, as written
Css.props("inline-size");

// @ts-expect-error a gradient runs toward a side of the box or along an angle
Css.linearGradient("inline-end", "#000", "transparent");

// @ts-expect-error a bound of a track is no whole track
Css.minmax(0, Css.tracks(["1fr"]));

Look.make({ inlineSize: Css.over(Css.times("1rem", 4), 3) });

// @ts-expect-error a length is divided by a number, never by a length
Css.over("1rem", "2px");

// @ts-expect-error a rounded length is rounded to a length
Css.round("1rem", "1s");
