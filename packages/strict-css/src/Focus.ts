/**
 * Focus: how an element shows its keyboard's focus. A look writes no outline: `outlineStyle`,
 * `outlineWidth`, `outlineColor` and `outlineOffset` are written by a constructor here (or by
 * `Forced.edge`), whose output the build reads exactly, and each states how the element shows its
 * focus. A drawing that writes none keeps the browser's own ring, which WCAG 2.2 1.4.11 exempts.
 *
 * - `Focus.ring` draws an outline outside the box under `:focus-visible`, in one color or two.
 * - `Focus.inside` draws it inside the box, for an item a scroller clips.
 * - `Focus.within` draws it on a container while focus is inside it.
 * - `Focus.delegated` removes the element's own ring: `Style.on` names the container that draws
 *   it, `focus: { within }`.
 * - `Focus.waived({ because })` removes the ring and says why no indicator is owed.
 * - `Focus.shown(fields)` writes what can hide or move an element that takes focus (`opacity`,
 *   `scale`, `zoom`, `rotate`, `translate`, `transform`, `clipPath`, `offset*`): the build reads it
 *   in each cell of focus, where the element and its ring are drawn whole. An element that takes
 *   focus is given these keys by it alone.
 *
 * ```ts
 * import * as Focus from "@kutur-kit/strict-css/Focus"
 *
 * const ring = Focus.ring({ color: focusColor.ring, width: "2px", gap: "2px" })
 * const anywhere = Focus.ring({ color: "#0b0b0b", halo: "#ffffff", width: "2px", gap: "2px" })
 * const item = Focus.inside({ color: focusColor.ring, width: "2px" })
 * ```
 *
 * Under forced colors a ring outside the box is drawn in `CanvasText`, and one inside it in the
 * text of its element's own pair, `CanvasText` unless the constructor is told another: an author
 * outline there takes the element's forced text, which is `HighlightText` on a highlighted item,
 * white on the page's white Canvas.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Value } from "./Css.ts";
import type { Entry } from "./internal/branches.ts";
import type { Uncanonical } from "./internal/printed.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import * as Css from "./Css.ts";
import * as Forced from "./Forced.ts";
import { guardedKeys } from "./internal/classes.ts";
import { InvalidValue, shown as shownValue } from "./internal/errors.ts";
import { edgeFields, edgeOf } from "./internal/forced.ts";
import { fromFields, fromSlots, lookIn, lookOf, merged } from "./internal/look.ts";
import {
  becauseOf,
  focusSlot,
  haloSlot,
  putStatement,
  type FacetName,
} from "./internal/statement.ts";

/**
 * How an element shows its focus, in a look's fields as `focus`. It emits no CSS. `Style.on`
 * reads it of an element that takes focus, and the build reads the ring by it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Facet<out N extends FacetName = FacetName> {
  readonly "~strict-css/Focus": N;
}

/**
 * The fields of a look a focus constructor made: its outline, and its facet.
 *
 * @since 0.1.0
 * @category models
 */
export type Fields<N extends FacetName, Extra = unknown> = {
  readonly outlineStyle: Drawn;
  readonly outlineWidth: Drawn;
  readonly outlineOffset: Drawn;
  readonly outlineColor: Drawn;
  readonly focus: Facet<N>;
} & Extra;

/**
 * An outline's field as a focus constructor writes it: the build reads it, and no type reads it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Drawn {
  readonly "~strict-css/Focus/drawn": true;
}

// The keywords every key takes, and the colors forced colors and the text decide: a ring of any
// is a color the build does not know, or one drawn in the text's color.
type Wide = "inherit" | "initial" | "unset" | "revert" | "revert-layer" | "revert-rule";

type HexDigit =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "a"
  | "b"
  | "c"
  | "d"
  | "e"
  | "A"
  | "B"
  | "C"
  | "D"
  | "E";

// A hex color whose alpha is below 1: a fourth digit other than f, or an alpha pair other than ff.
type Translucent<V> = V extends `#${infer _R}${infer _G}${infer _B}${infer A}`
  ? A extends HexDigit
    ? true
    : A extends `${string}${string}${string}${infer H}${infer L}`
      ? `${H}${L}` extends "ff" | "FF" | "fF" | "Ff"
        ? false
        : L extends ""
          ? false
          : true
      : false
  : false;

// What a part's fact or a view's value reads: a fact of a part is a read that is no marker of the
// package's, which start with `~`.
type PartRead<V> =
  V extends Value<"color", infer R>
    ? Exclude<R, `~${string}`> extends never
      ? false
      : true
    : false;

/**
 * What a ring's color takes: a color the build knows and that is opaque. `currentColor`, a wide
 * keyword, a system color, a color of an alpha below 1 and a value a part or a view writes are
 * each a type error (F2): Chromium draws no ring in a clear color, and the text's color is the
 * text's token, written as such.
 *
 * @since 0.1.0
 * @category models
 */
export type Opaque<C> = C extends "currentColor" | "currentcolor" | Wide
  ? Wrong<"a ring's color is a color the build knows: currentColor and a wide keyword are the text's or another element's. Write the token the text reads">
  : C extends "transparent" | { readonly "~System": string }
    ? Wrong<"a focus ring's color must be opaque, and the page's own: Chromium draws no ring in a clear one, and forced colors draw their own">
    : Translucent<C> extends true
      ? Wrong<"a focus ring's color must be opaque: Chromium draws no ring in a clear one">
      : C extends { readonly "~Alpha": infer A }
        ? [A] extends [1]
          ? unknown
          : Wrong<"a focus ring's color must be opaque: Chromium draws no ring in a clear one">
        : PartRead<C> extends true
          ? Wrong<"a ring's color is one the build knows: a part's fact or a view's value is not">
          : unknown;

// What a color of text takes, as `Look.make` holds it.
type Colored<V> =
  Look.Checked<{ readonly color: V }> extends infer C
    ? "color" extends keyof C
      ? C["color"]
      : C
    : never;

// A shadow as `Look.make` holds it.
type Shadowed<V> =
  Look.Checked<{ readonly boxShadow: V }> extends infer C
    ? "boxShadow" extends keyof C
      ? C["boxShadow"]
      : C
    : never;

/**
 * A width or a gap: a length in pixels, which the build reads exactly.
 *
 * @since 0.1.0
 * @category models
 */
export type Px = `${number}px`;

// A width of 1px or more, and a gap of 0px or more, each written in decimals as JavaScript prints
// the number, as `pxOf` reads it and as every other key takes a length (round c2: "1.0px" was
// taken here alone, and "01px" by the run alone).
type Decimal<V> = V extends `${string}${"e" | "E"}${string}px` | `${string}.px`
  ? false
  : [Uncanonical<V>] extends [never]
    ? true
    : false;

type Thick<W> = W extends `-${string}` | `0${string}` | `.${string}`
  ? Wrong<"a ring's width is 1px or more, written in decimals as JavaScript prints the number">
  : Decimal<W> extends true
    ? unknown
    : Wrong<"a ring's width is 1px or more, written in decimals as JavaScript prints the number">;

type Gap<G> = G extends `-${string}`
  ? Wrong<"a ring's gap is 0px or more, written in decimals as JavaScript prints the number">
  : Decimal<G> extends true
    ? unknown
    : Wrong<"a ring's gap is 0px or more, written in decimals as JavaScript prints the number">;

const focusVisible = ":focus-visible";

const forcedColors = "@forced-colors";

const outlineWrites: ReadonlySet<string> = new Set([
  "outlineStyle",
  "outlineWidth",
  "outlineOffset",
  "outlineColor",
  "boxShadow",
]);

const unmarked = (): never => {
  throw new InvalidValue({
    where: "Focus",
    value: "a mark",
    takes: "A look of Focus is marked by Look.merge with the look that holds the mark.",
  });
};

// A cast may hand any value: the run reads the length again.
const pxOf = (where: string, given: Px, least: number): number => {
  const found = Predicate.isString(given)
    ? /^(-?(?:0|[1-9]\d*)(?:\.\d*[1-9])?)px$/.exec(given)
    : null;

  const n = found === null ? Number.NaN : Number(found[1]);

  if (!(n >= least)) {
    throw new InvalidValue({
      where,
      value: shownValue(given),
      takes:
        least > 0
          ? "It takes a length in pixels of 1px or more, written in decimals as JavaScript prints the number: 1px, 1.5px."
          : "It takes a length in pixels of 0px or more, written in decimals as JavaScript prints the number: 0px, 1.5px.",
    });
  }

  return n;
};

// The color of a ring, held to what the run can read of the types' rule: no keyword the text or
// another element decides, and no clear text color.
const colorOf = <C>(where: string, given: C): Entry => {
  if (
    Predicate.isString(given) &&
    /^(?:currentcolor|transparent|inherit|initial|unset|revert|revert-layer|revert-rule)$/i.test(
      given,
    )
  ) {
    throw new InvalidValue({
      where,
      value: shownValue(given),
      takes:
        "A focus ring's color must be opaque and known to the build: Chromium draws no ring in a clear one, and currentColor is the text's. Write the text's token.",
    });
  }

  if (!Predicate.isString(given) && !Predicate.isObject(given)) {
    throw new InvalidValue({ where, value: shownValue(given), takes: "It takes a color." });
  }

  // SAFETY: a color, which the key reads again when the look is made.
  return given as Entry;
};

/** The edge under forced colors a constructor was given, read from `Forced.edge`'s look. */
const edgeGiven = (where: string, given: Forced.Edge | undefined) => {
  if (given === undefined) return undefined;

  const found = edgeOf(given);

  if (found === undefined) {
    throw new InvalidValue({
      where: `${where}: edge`,
      value: shownValue(given),
      takes: "It takes Forced.edge({ color, inside }).",
    });
  }

  return found;
};

interface Drawing {
  readonly where: string;
  readonly facet: "ring" | "inside" | "within";
  /** The condition the ring is drawn under. */
  readonly when: string;
  readonly color: Entry;
  readonly forced: Forced.Name;
  readonly width: string;
  readonly offset: string;
  readonly halo: Entry | undefined;
  readonly gap: string;
  readonly under: Entry | undefined;
  readonly edge: ReturnType<typeof edgeOf>;
}

// The outline of a ring under its condition, and the edge at rest under forced colors where it
// has one. Where both hold, the ring is drawn: the edge never holds under the ring's condition.
const drawn = (made: Drawing): Look.Any => {
  // SAFETY: `Forced.as` makes a value that stands for its branches, which a field reads in its
  // place.
  const color = Forced.as(made.color, made.forced) as Entry;

  const ring = new Map<string, Entry>([
    ["outlineStyle", "solid"],
    ["outlineWidth", made.width],
    ["outlineOffset", made.offset],
    ["outlineColor", color],
  ]);

  const edge =
    made.edge === undefined
      ? undefined
      : new Map<string, Entry>(Object.entries(edgeFields(made.edge)));

  const fields: Record<string, Entry> = {};

  for (const [key, value] of ring) {
    fields[key] =
      edge === undefined
        ? { [made.when]: value }
        : { [forcedColors]: { [`!${made.when}`]: edge.get(key) ?? value }, [made.when]: value };
  }

  if (made.halo !== undefined) {
    // SAFETY: the gap is a length in pixels and the halo a color, each read by `pxOf` and
    // `colorOf`; `fromFields` reads the shadow again.
    const band = Css.shadow({ spread: made.gap as never, color: made.halo as never }) as Entry;

    // SAFETY: the shadows under the ring are a shadow list, as `under` takes; read again as above.
    fields["boxShadow"] =
      made.under === undefined
        ? { [made.when]: band }
        : {
            rest: made.under,
            [made.when]: Css.shadows(band as never, made.under as never) as Entry,
          };
  }

  const held = fromFields(made.where, fields, unmarked, outlineWrites);

  const statements = [
    focusSlot(made.facet),
    ...(made.halo === undefined
      ? []
      : [
          haloSlot(
            fromFields(made.where, { color: made.halo }, unmarked).slots.get("color")?.field ?? {
              branches: [],
              reads: [],
            },
          ),
        ]),
  ];

  return lookOf(merged(made.where, [held, fromSlots(statements)]));
};

/**
 * What `Focus.ring` takes: the ring's color, its width and the gap between it and the box. With
 * `halo`, the gap is a band of that color between the outline and the box, drawn as a box-shadow
 * (WCAG technique C40); the ring then owns `boxShadow`, and `under` holds the row's other
 * shadows. `edge` is the outline under forced colors at rest, `Forced.edge(...)`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Ring<C, W, G, H, U> {
  readonly color: C;
  readonly width: W;
  readonly gap: G;
  readonly halo?: H;
  readonly under?: U;
  readonly edge?: Forced.Edge;
}

// The halo's fields where the ring has one.
type HaloFields<H> = [H] extends [never]
  ? unknown
  : { readonly boxShadow: Drawn; readonly halo: Drawn };

/**
 * A ring outside the border box under `:focus-visible`, and nothing at rest. The build holds its
 * color to 3:1 against every region the element may lie on, in every scheme and theme, and
 * against the element's own fill where the gap is 0. With `halo`, the two colors are held 9:1
 * apart, and the ring is seen over any backdrop (`Surface.unknown` too). Under forced colors it is
 * drawn in `CanvasText`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const ring = <
  const C,
  const W extends Px,
  const G extends Px,
  const H = never,
  const U = never,
>(values: {
  readonly color: C & Colored<C> & Opaque<C>;
  readonly width: W & Thick<W>;
  readonly gap: G & Gap<G>;
  readonly halo?: H & Colored<H> & Opaque<H>;
  readonly under?: U & Shadowed<U>;
  readonly edge?: Forced.Edge;
}): Look.Look<Fields<"ring", HaloFields<H>>> =>
  // SAFETY: the look's fields are the ones its type names; `drawn` writes them.
  drawn({
    where: "Focus.ring",
    facet: "ring",
    when: focusVisible,
    color: colorOf("Focus.ring: color", values.color),
    forced: "CanvasText",
    width: `${pxOf("Focus.ring: width", values.width, 1)}px`,
    offset: `${pxOf("Focus.ring: gap", values.gap, 0)}px`,
    gap: `${pxOf("Focus.ring: gap", values.gap, 0)}px`,
    halo: values.halo === undefined ? undefined : colorOf("Focus.ring: halo", values.halo),
    under: values.under as Entry | undefined,
    edge: edgeGiven("Focus.ring", values.edge),
  }) as never;

/**
 * The system color a ring inside the box is drawn in under forced colors: the text of the pair
 * the element's own fill is drawn in there. `CanvasText` on an author's fill, which the engine
 * forces to Canvas; `HighlightText` on a surface of `Forced.pair("highlight")`.
 *
 * @since 0.1.0
 * @category models
 */
export type InsideForced = "CanvasText" | "HighlightText" | "ButtonText" | "FieldText" | "LinkText";

const insideNames: ReadonlyArray<string> = [
  "CanvasText",
  "HighlightText",
  "ButtonText",
  "FieldText",
  "LinkText",
];

/**
 * A ring inside the border box under `:focus-visible` (an offset of minus its width), for an item
 * a scroller clips or a segment in its well. The build holds its color to 3:1 against the
 * element's own fill in each cell of focus, its states among them. Under forced colors it is drawn
 * in `forced`, `CanvasText` unless given: the text of the pair the element's own fill is drawn in,
 * `HighlightText` on a highlighted item. Chromium does not keep `currentColor` there: an inside
 * ring of `currentColor` on a highlighted item computed to Highlight, the item's own fill
 * (test/built/owed.test.ts).
 *
 * @since 0.1.0
 * @category constructors
 */
export const inside = <const C, const W extends Px>(values: {
  readonly color: C & Colored<C> & Opaque<C>;
  readonly width: W & Thick<W>;
  readonly forced?: InsideForced;
  readonly edge?: Forced.Edge;
}): Look.Look<Fields<"inside">> => {
  const width = pxOf("Focus.inside: width", values.width, 1);
  const forced = values.forced ?? "CanvasText";

  if (!insideNames.includes(forced)) {
    throw new InvalidValue({
      where: "Focus.inside: forced",
      value: shownValue(values.forced),
      takes: `It takes the text of a pair: ${insideNames.join(", ")}.`,
    });
  }

  // SAFETY: the look's fields are the ones its type names; `drawn` writes them.
  return drawn({
    where: "Focus.inside",
    facet: "inside",
    when: focusVisible,
    color: colorOf("Focus.inside: color", values.color),
    forced,
    width: `${width}px`,
    offset: `-${width}px`,
    gap: "0px",
    halo: undefined,
    under: undefined,
    edge: edgeGiven("Focus.inside", values.edge),
  }) as never;
};

/**
 * A ring on a container while focus is inside it: `when: "focus-visible"` draws it while an
 * element inside shows the keyboard's ring (`:has(:focus-visible)`), and `"focus-within"` while
 * any element inside has focus. It is read as `Focus.ring` is, and is the drawing `Style.on`
 * names with `focus: { within }` for an element that delegates its ring.
 *
 * @since 0.1.0
 * @category constructors
 */
export const within = <
  const C,
  const W extends Px,
  const G extends Px,
  const H = never,
  const U = never,
>(values: {
  readonly color: C & Colored<C> & Opaque<C>;
  readonly width: W & Thick<W>;
  readonly gap: G & Gap<G>;
  readonly when: "focus-visible" | "focus-within";
  readonly halo?: H & Colored<H> & Opaque<H>;
  readonly under?: U & Shadowed<U>;
  readonly edge?: Forced.Edge;
}): Look.Look<Fields<"within", HaloFields<H>>> => {
  if (values.when !== "focus-visible" && values.when !== "focus-within") {
    throw new InvalidValue({
      where: "Focus.within: when",
      value: shownValue(values.when),
      takes: 'It takes "focus-visible" or "focus-within".',
    });
  }

  // SAFETY: the look's fields are the ones its type names; `drawn` writes them.
  return drawn({
    where: "Focus.within",
    facet: "within",
    when: values.when === "focus-within" ? ":focus-within" : ":has(:focus-visible)",
    color: colorOf("Focus.within: color", values.color),
    forced: "CanvasText",
    width: `${pxOf("Focus.within: width", values.width, 1)}px`,
    offset: `${pxOf("Focus.within: gap", values.gap, 0)}px`,
    gap: `${pxOf("Focus.within: gap", values.gap, 0)}px`,
    halo: values.halo === undefined ? undefined : colorOf("Focus.within: halo", values.halo),
    under: values.under as Entry | undefined,
    edge: edgeGiven("Focus.within", values.edge),
  }) as never;
};

// The look of a facet that removes the element's ring: `outline-style: none`, which the
// browser's `:focus-visible` ring yields to, as an author's rule beats the browser's.
const removed = (where: string, facet: "delegated" | "waived"): Look.Any =>
  lookOf(
    merged(where, [
      fromFields(where, { outlineStyle: "none" }, unmarked, outlineWrites),
      fromSlots([focusSlot(facet)]),
    ]),
  );

// SAFETY: the look's fields are the ones its type names: `removed` writes them.
const delegatedLook = removed("Focus.delegated", "delegated") as Look.Look<{
  readonly outlineStyle: Drawn;
  readonly focus: Facet<"delegated">;
}>;

/**
 * Removes the element's own ring: the container around it draws it. `Style.on` of an element
 * that takes focus with this look names the container, `focus: { within: drawing }`, a drawing
 * made with `Focus.within`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const delegated = delegatedLook;

/**
 * Removes the element's ring and says why no indicator is owed, which the build's report lists:
 * a popup that holds focus only until it moves to its first control.
 *
 * @since 0.1.0
 * @category constructors
 */
export const waived = <const B extends string>(statement: {
  readonly because: B & Forced.Because<B>;
}): Look.Look<{ readonly outlineStyle: Drawn; readonly focus: Facet<"waived"> }> => {
  const because = becauseOf("Focus.waived", statement);

  putStatement({ by: "Focus.waived", because, stack: new Error("at").stack });

  // SAFETY: the look's fields are the ones its type names.
  return removed("Focus.waived", "waived") as never;
};

// --- What an element that takes focus is drawn by ---------------------------------------------

/**
 * The keys that can hide or move an element and its ring: an element that takes focus is given
 * them by `Focus.shown` alone, which the build reads in each cell of focus.
 *
 * @since 0.1.0
 * @category models
 */
export type Guarded =
  | "opacity"
  | "scale"
  | "zoom"
  | "rotate"
  | "translate"
  | "transform"
  | "clipPath"
  | "offsetAnchor"
  | "offsetDistance"
  | "offsetPath"
  | "offsetPosition"
  | "offsetRotate";

const guarded: ReadonlyArray<string> = guardedKeys;

/**
 * A field `Focus.shown` wrote: the value, which the build reads in each cell of focus.
 *
 * @since 0.1.0
 * @category models
 */
export interface Shown<out V> {
  readonly "~strict-css/Focus/shown": V;
}

// What `Focus.shown` takes: the keys that hide or move, each a field a look takes.
type CheckedShown<F> = {
  readonly [K in keyof F]: K extends Guarded
    ? Look.Checked<F> extends infer C
      ? K extends keyof C
        ? C[K]
        : C
      : never
    : Wrong<`Focus.shown takes opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys alone: write "${K & string}" in a look, where an inset or a margin is bounded where the element is drawn`>;
};

// A look `Focus.shown` takes: the keys of animations alone, as `Motion.animations` writes them.
type CheckedAnimations<L> = "animationName" extends keyof Look.FieldsOf<L>
  ? [Exclude<keyof Look.FieldsOf<L>, `animation${string}`>] extends [never]
    ? unknown
    : Wrong<"Focus.shown takes a look of Motion.animations(...) alone: write the other keys in a look of their own">
  : Wrong<"Focus.shown takes a look of Motion.animations(...), or fields of opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys">;

/**
 * The fields of animations `Focus.shown` ran: their keyframes, which the build reads in each cell
 * of focus, and how they run.
 *
 * @since 0.1.0
 * @category models
 */
export type ShownAnimations<F> = {
  readonly [K in keyof F]: K extends "animationName" ? Shown<F[K]> : F[K];
};

/**
 * What `Focus.shown` takes: fields of the keys that hide or move, or a look of animations whose
 * keyframes set them.
 *
 * @since 0.1.0
 * @category models
 */
export type ShownOf = <const F>(given: F & CheckedGiven<F>) => ShownLook<F>;

// What `Focus.shown` says of what it is given, in one signature, so its sentence is the one an
// author reads (round keys2: two overloads showed `Wrong<never>` of the last one): a look of
// animations, fields of the keys that hide or move, and a run or a list of runs, which a look of
// animations wraps.
type CheckedGiven<F> = F extends Look.Any
  ? CheckedAnimations<F>
  : F extends { readonly "~strict-css/Motion/animation": unknown }
    ? Wrong<"Focus.shown takes a look of animations: wrap the run in Motion.animations(Motion.animate(keyframes, { duration }))">
    : F extends ReadonlyArray<unknown>
      ? Wrong<"Focus.shown takes a look of animations: wrap the runs in Motion.animations(...runs)">
      : CheckedShown<F>;

// The look `Focus.shown` makes of what it is given.
type ShownLook<F> = F extends Look.Any
  ? Look.Look<ShownAnimations<Look.FieldsOf<F>>>
  : Look.Look<{ readonly [K in keyof F]: Shown<F[K]> }>;

// The keys a look of animations writes.
const isAnimationKey = (id: string): boolean => id.startsWith("animation");

/**
 * What can hide or move an element that takes focus, and its ring: an opacity, a scale or a zoom,
 * a turn, a move, a transform, a clip, a motion path. The build reads each in every cell of the
 * element's focus (under `:focus-visible`, forced colors among them) and refuses one where the
 * element, or the ring around it, is not seen (SC122): an opacity other than 1 outside a disabled
 * cell, a factor below 0.5, a move off the page, a clip of a ring outside the box or of the
 * browser's. An element that takes focus (by its tag or its part) is given these keys by this
 * alone, so the build knows each row that takes focus and moves. A value that hides and moves
 * nothing (an opacity or a scale of 1, `"none"`) is written by a look.
 *
 * Keyframes that set one of them are run by `Focus.shown(Motion.animations(...))`: the build
 * reads the frames each run holds the element in (its last where it fills forwards, every stop
 * where it repeats without end or runs past 5 seconds) in each cell of focus as it reads the
 * keys.
 *
 * ```ts
 * const pressed = Focus.shown({ scale: { [Cond.active]: 0.98 } })
 * const enters = Focus.shown(Motion.animations(Motion.animate(rise, { duration: time.fast })))
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
// SAFETY: the overloads are what the function reads its argument as: a look, which it holds to
// animations, or fields, which `fromFields` reads again.
export const shown: ShownOf = (<const F>(fields: F & CheckedGiven<F>) => {
  const where = "Focus.shown";
  const look = Predicate.isObjectOrArray(fields) ? lookIn(fields) : undefined;

  if (look !== undefined) {
    const other = [...look.slots.keys()].find((id) => !isAnimationKey(id));

    if (other !== undefined || !look.slots.has("animationName")) {
      throw new InvalidValue({
        where,
        value:
          other === undefined
            ? "a look of no animation"
            : `a look of the key ${JSON.stringify(other)}`,
        takes:
          "It takes a look of Motion.animations(...) alone, or fields of opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys.",
      });
    }

    return lookOf(
      fromSlots(
        [...look.slots.values()].map((slot) =>
          slot.id === "animationName" ? { ...slot, shown: true as const } : slot,
        ),
      ),
    );
  }

  // SAFETY: a look's fields, which `fromFields` reads again as the run sees them.
  const given: Readonly<Record<string, Entry>> = fields as never;

  const other = Predicate.isObject(given)
    ? Object.keys(given).find((key) => !guarded.includes(key))
    : undefined;

  if (!Predicate.isObject(given) || Array.isArray(given) || other !== undefined) {
    throw new InvalidValue({
      where,
      value: other === undefined ? shownValue(given) : `the key ${JSON.stringify(other)}`,
      takes:
        "It takes opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys: what hides or moves an element that takes focus.",
    });
  }

  const held = fromFields(where, given, unmarked);

  return lookOf(
    fromSlots([...held.slots.values()].map((slot) => ({ ...slot, shown: true as const }))),
  );
}) as ShownOf;

/**
 * The facets of a look's fields: how each look of a drawing shows the focus.
 *
 * @since 0.1.0
 * @category models
 */
export type FacetOf<F> = F extends { readonly focus: Facet<infer N> } ? N : "browser";
