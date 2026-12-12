// What the port of effect/ui/kit's components to this package asked for, as the types hold it:
// each exact type claimed, and each rejection on its own line.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiScrollArea from "effect/ui/kit/ScrollArea";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

declare const h: Html.H<never>;

// --- Cond.and of more than two ----------------------------------------------------------------

export const pickable = Cond.and(
  Cond.hover,
  Cond.hoverable,
  Cond.not(Cond.disabled),
  Cond.not(Cond.checked),
);

holds<Equal<typeof pickable, ":hover&@hover&!:disabled&!:checked">>();

// @ts-expect-error -- ":hover" is named twice
Cond.and(Cond.hover, Cond.hoverable, Cond.hover);

// @ts-expect-error -- a literal and its negation never hold at once
Cond.and(Cond.hover, Cond.hoverable, Cond.not(Cond.hover));

// --- Cond.focusVisibleWithin ------------------------------------------------------------------

// It says more than `focusWithin`: the two are branches of one property, with no nesting.
export const ringed = Look.make({
  columnRuleStyle: {
    rest: "none",
    [Cond.focusWithin]: "dotted",
    [Cond.focusVisibleWithin]: "solid",
  },
});

const row = Cond.mark("portedRow");

// @ts-expect-error -- a mark is not read by Cond.focusVisibleWithin: a browser reads no :has() inside another
Cond.has(row, Cond.focusVisibleWithin);

// --- Part.facts: what a variable is otherwise is a text of its kind ----------------------------

export const placed = Part.facts({
  vars: { anchorWidth: ["length", "0px"], transformOrigin: ["position", "top left"] },
});

holds<Equal<typeof placed.vars.transformOrigin, Css.Value<"position", "--transformOrigin">>>();

Part.facts({
  // @ts-expect-error -- "auto" is no length
  vars: { frontmostHeight: ["length", "auto"] },
});

Part.facts({
  // @ts-expect-error -- "left top" is no text of a position: the side down is written first
  vars: { transformOrigin: ["position", "left top"] },
});

// --- Look.omit ----------------------------------------------------------------------------------

const base = Look.make({ userSelect: "none", paddingInline: "4px", color: "#111" });

export const unselectable = Look.omit(base, ["userSelect"]);

holds<
  Equal<
    Look.FieldsOf<typeof unselectable>,
    { readonly paddingInline: "4px"; readonly color: "#111" }
  >
>();

export const oneSide = Look.omit(base, ["paddingInlineEnd"]);

holds<
  Equal<
    Look.FieldsOf<typeof oneSide>,
    { readonly userSelect: "none"; readonly color: "#111"; readonly paddingInlineStart: "4px" }
  >
>();

// @ts-expect-error -- the look does not set "opacity"
Look.omit(base, ["opacity"]);

// A part that writes a key inline takes the look less that key, and refuses the look whole.
const stepper = Part.make("stepper", Part.facts({ writes: ["userSelect"] }), {});

export const step = Recipe.make(stepper, { base: unselectable });

// @ts-expect-error -- the part writes these inline
Recipe.make(stepper, { base });

// --- Css.props, Css.env, Css.radialGradient -----------------------------------------------------

export const kept = Css.props("display", "overlay");

// @ts-expect-error -- "underlay" is no key of a look
Css.props("display", "underlay");

// @ts-expect-error -- the surroundings have the insets, the keyboard's and the title bar's, and no other name
Css.env("viewport-inset-height");

// @ts-expect-error -- a gradient's centre is two lengths
Css.radialGradient(["center", "50%"], "#000", "#fff");

// --- lend: an element drawn for a part that takes it beside its own ----------------------------

const thumbFacts = Part.facts({ states: { scrolling: true }, sometimes: ["height", "width"] });

const thumb = Recipe.make(Part.make("thumb", thumbFacts, {}), {
  base: Look.make({ flexShrink: 0 }),
});

const track = Look.make({ display: "flex" });

declare const scrollArea: Component.Headless.Parts<typeof UiScrollArea.ScrollArea>;

// A scrollbar of effect/ui/kit takes its thumb as a second element, which the element the
// scrollbar's part is given lends. The result is the scrollbar, sealed, or `undefined` where
// the part draws none.
export const bar = Style.on(h, "div", track, {
  part: (element) => {
    // A lent element has the type of any drawn one: its class, its style and the states of its
    // part are refused.
    const lent = Style.on(h, "div", thumb, { lend: element });

    holds<
      Equal<
        typeof lent,
        Style.SealedElement<never, Style.Drawn, Html.Events, HTMLDivElement, "div", "scrolling">
      >
    >();

    // @ts-expect-error -- this element's class and style are its recipe's
    lent.attr("style", "box-shadow:none");

    // @ts-expect-error -- this attribute is a state of the element's part
    lent.attr("data-scrolling", "");

    return scrollArea.scrollbar({ element, thumb: lent, keepMounted: true });
  },
});

holds<
  Equal<
    typeof bar,
    Style.SealedElement<never, Style.Drawn, Html.Events, HTMLDivElement, "div"> | undefined
  >
>();

// What lends is the element a part is given, and nothing else: an element is lent inside the
// part that takes it.

// @ts-expect-error -- `true` is no element of a part
Style.on(h, "div", thumb, { lend: true });

// @ts-expect-error -- an element `h` makes is not one a part is given
Style.on(h, "div", thumb, { lend: h.div });

// @ts-expect-error -- a drawn element is not one a part is given
Style.on(h, "div", thumb, { lend: Style.on(h, "div", track) });

// --- wrap: places, and writes nothing ----------------------------------------------------------

Style.on(h, "div", thumb, {
  // @ts-expect-error -- wrap returns an element that holds the one it is given: h.section.children(drawn)
  wrap: () => Style.on(h, "div", track),
});

Style.on(h, "div", thumb, {
  // @ts-expect-error -- this element's class and style are its recipe's
  wrap: (drawn) => h.section.children(drawn.attr("style", "box-shadow:none")),
});

Style.on(h, "div", thumb, {
  // @ts-expect-error -- this attribute is a state of the element's part
  wrap: (drawn) => h.section.children(drawn.attr("data-scrolling", "")),
});
