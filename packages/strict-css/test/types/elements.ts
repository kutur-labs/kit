// What the types reject where a look meets an element: a look is no string, a part's facts, a
// caller's override, and the seal. Each `@ts-expect-error` is a claim of the README: the
// typecheck fails if its line starts compiling. The lines without one are the same call written
// correctly.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Style from "../../src/Style.ts";
import {
  appear,
  bar,
  brand,
  button as ButtonPart,
  control,
  meter,
  sizes,
  stack,
  tones,
  variants,
} from "../fixtures/button.css.ts";
import { Button } from "../fixtures/button.ts";
import * as Kit from "../fixtures/facts.ts";
import { origin, parts, popup } from "../fixtures/popover.css.ts";
import { PopoverBackdrop, PopoverPositioner, type PopoverParts } from "../fixtures/popover.ts";
import { palette, progress, scale } from "../fixtures/tokens.css.ts";

declare const h: Html.H<never>;

declare const popover: PopoverParts;

const press = () => undefined;

const fades = Look.make({ opacity: [1, Cond.state("open")(0)] });

const dims = Look.make({ opacity: [1, Cond.state("disabled")(0.3)] });

const wrongSide = Look.make({ opacity: [1, Cond.state("side", "tpo")(0)] });

const rightSide = Look.make({
  opacity: [1, Cond.state("side", "top")(0), Cond.state("instant")(1)],
});

const inset = Look.make({ insetInline: 0 });

const flat = Look.make({ boxShadow: "none" });

const hidden = Look.make({ display: "none" });

const filled = Look.make({ backgroundColor: palette.danger });

const wide = Look.make({ maxInlineSize: "30rem" });

const quote = Look.pseudo("::before", { content: Css.str("x") });

const row = Cond.mark("row");

/** The conditions of other elements and of the page, in one look. */
export const cell = Look.make({
  opacity: [
    0.6,
    row.within(Cond.hover)(1),
    Cond.focusWithin(1),
    Cond.has(Cond.focusVisible)(1),
    Cond.aria("disabled", "true")(0.4),
  ],
  marginBlockStart: ["0.5rem", Cond.first("0rem")],
  cornerShape: ["round", Cond.supports("cornerShape", "squircle")("squircle")],
});

// --- A look is not a string ------------------------------------------------------------------

// @ts-expect-error a look is no class token: `.class(look)` would skip the merge
h.div.class(control);

// @ts-expect-error nor a string to build one from
export const joined: string = control;

// @ts-expect-error a class string is no look
h.div.pipe(Style.on("mt-4"));

// A list among the looks is its looks, in their place.
h.div.pipe(Style.on(stack[1], [stack[2], false, [stack[3]]]));

// @ts-expect-error a class string in a list among the looks is no look either
h.div.pipe(Style.on(stack[1], [stack[2], "mt-4"]));

// @ts-expect-error the head's entry for `<html>` is no class token
h.div.class(Style.root(stack[1]));

// --- A look that reads a fact needs a part that has it -----------------------------------------

h.div.pipe(Style.on(row.look, cell));

// @ts-expect-error a plain element has no `data-disabled`
h.div.pipe(Style.on(variants.ghost));

// @ts-expect-error the root has no state either
Style.root(control);

// @ts-expect-error an element with no part has no variable effect/ui/kit writes
h.div.pipe(Style.on(origin));

// @ts-expect-error a look on the root reads no fact
Style.root(origin);

h.div.pipe(Style.part(parts.popup, [origin, rightSide], undefined, popover.popup));

// @ts-expect-error the Button has no `open` state
h.button.pipe(Style.part(ButtonPart, [fades]));

// @ts-expect-error a state's values are facts: the popup's side is never "tpo"
h.div.pipe(Style.part(parts.popup, [wrongSide], undefined, popover.popup));

// @ts-expect-error the title has no variable of the positioner's
h.h2.pipe(Style.part(parts.title, [origin], undefined, popover.title));

// --- What a part writes inline, no look sets ---------------------------------------------------

// @ts-expect-error effect/ui/kit writes the positioner's position inline
h.div.pipe(Style.part(parts.positioner, [popup.backdrop], undefined, popover.positioner));

// @ts-expect-error a group sets its longhands: effect/ui/kit writes the positioner's insets
h.div.pipe(Style.part(parts.positioner, [inset], undefined, popover.positioner));

// @ts-expect-error a contract allows no property the part writes
Part.allow(Kit.Popover.positioner, ["position"]);

// @ts-expect-error nor a group that holds one
Part.allow(Kit.Popover.positioner, ["insetInline"]);

// @ts-expect-error a contract allows no `animationName`
Part.allow(Kit.Button.root, ["animationName"]);

// @ts-expect-error a contract is made of facts, not of a contract
Part.deny(ButtonPart, ["color"]);

// @ts-expect-error a part for <div> takes no <span>
h.span.pipe(Style.part(parts.positioner, [popup.positioner], undefined, popover.positioner));

// --- A caller's override -----------------------------------------------------------------------

/** What a caller may pass: looks the contract allows, holes and lists of them. */
export const overridden = [
  Button(h, { variant: "solid", tone: "accent", size: "lg", style: [brand, wide] }),
  Button(h, { style: dims }),
  Button(h, { style: [tones.danger, false, [sizes.sm, undefined]] }),
  PopoverPositioner(h, popover, { style: wide }),
  h.div.pipe(Style.part(meter, [bar, Style.set(progress, 40)], filled)),
];

// @ts-expect-error the Button's contract denies `boxShadow`
Button(h, { style: flat });

// @ts-expect-error several looks as one set every key any of them sets
Button(h, { style: Look.all(wide, flat) });

Button(h, { style: Look.all(wide, filled) });

// @ts-expect-error several looks as one read every fact any of them reads
h.div.pipe(Style.on(Look.all(wide, dims)));

Style.body(stack[1], [stack[2]]);

// @ts-expect-error the looks of <body> read no state of a part
Style.body(dims);

// @ts-expect-error the positioner's contract denies `display`
PopoverPositioner(h, popover, { style: hidden });

// @ts-expect-error the positioner's contract lists no token group
PopoverPositioner(h, popover, { style: brand });

// @ts-expect-error a caller's look reads no state the part lacks
Button(h, { style: fades });

// @ts-expect-error keyframes are no caller's to set
Button(h, { style: appear });

// @ts-expect-error a pseudo-element the contract does not list
Button(h, { style: quote });

// @ts-expect-error a class string is no look
Button(h, { style: "mt-4" });

// @ts-expect-error an inline style object is no look
Button(h, { style: { boxShadow: "none" } });

// @ts-expect-error a dynamic value is the component's to set, never a caller's
Button(h, { style: Style.set(progress, 40) });

// @ts-expect-error a dynamic value is a number
Style.set(progress, "40%");

// @ts-expect-error a token is no dynamic property
Style.set(scale.density, 1);

// --- A sealed element --------------------------------------------------------------------------

const drawn = Button(h, { variant: "solid" });

const plain = h.div.pipe(Style.on(popup.title));

/** What a sealed element still takes: attributes, properties, children, parts. */
export const chained = [
  drawn.attr("aria-label", "Save").children("Save"),
  drawn.attrs({ "aria-pressed": "true", title: "Save" }),
  drawn.prop("value", "x").props({ tabIndex: 0 }),
  popover.trigger({ element: drawn }),
  plain.children(drawn),
  Style.root(brand),
];

// @ts-expect-error no inline style on a drawn element
drawn.style({ boxShadow: "none" });

// @ts-expect-error no class by hand
drawn.class("mt-4");

// @ts-expect-error nor through attr
drawn.attr("style", "box-shadow:none");

// @ts-expect-error nor a class through attr
drawn.attr("class", "mt-4");

// @ts-expect-error nor through attrs
drawn.attrs({ style: "box-shadow:none" });

// @ts-expect-error nor through the DOM property that writes a class
drawn.prop("className", "mt-4");

// @ts-expect-error nor through the DOM property that writes a style
drawn.prop("style", "box-shadow:none");

// @ts-expect-error nor through props
drawn.props({ style: "box-shadow:none" });

// @ts-expect-error nor through a class list
drawn.props({ classList: "x" });

// @ts-expect-error the seal outlasts the chain
drawn.attr("aria-label", "Save").style({ color: "red" });

// @ts-expect-error and children
drawn.children("Save").class("mt-4");

// @ts-expect-error the methods that return the builder keep the seal
drawn.on("click", press).key("k").style({ color: "red" });

// @ts-expect-error a headless part stacked on a drawn element keeps the seal
popover.trigger({ element: drawn }).class("mt-4");

// @ts-expect-error an element of your own is sealed the same
plain.style({ color: "red" });

// @ts-expect-error and through its children
plain.children("x").class("y");

// @ts-expect-error a void element is sealed the same
h.input.pipe(Style.on(popup.title)).class("x");

// --- A part that draws nothing -------------------------------------------------------------------

const backdrop = PopoverBackdrop(h, popover);

/** A part that returns `undefined` while its element is unmounted gives no element to seal. */
export const unmounted: undefined = backdrop === undefined ? backdrop : undefined;

// @ts-expect-error so its result is not chained on before it is known to be there
backdrop.children("x");
