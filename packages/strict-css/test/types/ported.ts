// What the port of effect/ui/kit's components to this package asked for, as the types hold it:
// each exact type claimed, and each rejection on its own line.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Style from "../../src/Style.ts";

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
  outlineStyle: { rest: "none", [Cond.focusWithin]: "dotted", [Cond.focusVisibleWithin]: "solid" },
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
const stepper = Part.make(Part.facts({ writes: ["userSelect"] }), {});

export const step = Recipe.make(stepper, { base: unselectable });

// @ts-expect-error -- effect/ui/kit writes these inline on this part
Recipe.make(stepper, { base });

// --- Css.props, Css.env, Css.radialGradient -----------------------------------------------------

export const kept = Css.props("display", "overlay");

// @ts-expect-error -- "underlay" is no key of a look
Css.props("display", "underlay");

// @ts-expect-error -- the surroundings have four insets and no other name
Css.env("keyboard-inset-height");

// @ts-expect-error -- a gradient's centre is two lengths
Css.radialGradient(["center", "50%"], "#000", "#fff");

// --- wrap: the drawn element given to a part as a second element -------------------------------

const thumb = Look.make({ flexShrink: 0 });

const track = Look.make({ display: "flex" });

// A part that takes two elements and returns the first, as a scrollbar of effect/ui/kit takes
// its thumb.
declare const scrollbar: <B, T>(parts: { readonly element: B; readonly thumb: T }) => B;

export const bar = Style.on(h, "div", thumb, {
  wrap: (drawn) =>
    Style.on(h, "div", track, { part: (element) => scrollbar({ element, thumb: drawn }) }).children(
      drawn,
    ),
});

Style.on(h, "div", thumb, {
  // @ts-expect-error -- wrap returns an element that holds the one it is given: h.section.children(drawn)
  wrap: () => Style.on(h, "div", track),
});
