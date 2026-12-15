/**
 * Surfaces: every fill an element paints, and what its text lies on. A look writes no fill and
 * no scheme: `backgroundColor`, `backgroundImage`, every `background*` longhand and
 * `colorScheme` are written by a constructor of this module, whose output the build reads
 * exactly.
 *
 * - `Surface.ground` makes the page's surface, and `Surface.page` paints it on `<html>`.
 * - `Surface.make` makes a region: what lies on the page lies on it, and is read over its fill
 *   in each of its states.
 * - `Surface.own` is a control's fill with its label's color: what lies on it names it in `on`.
 * - `Surface.decor` is a fill that holds no text: a scrim, a track, a separator, an image.
 * - `Surface.clear` paints nothing, for an element the engine would fill.
 * - `Surface.textFill` paints text in one color, as `background-clip: text` would.
 * - `Surface.scrollFade` fades the edges of a scroller past which its content lies.
 * - `Surface.mask` cuts what an element draws, with the reason it cuts nothing a reader needs.
 *
 * ```ts
 * import * as Surface from "@kutur-kit/strict-css/Surface"
 *
 * export const ground = Surface.ground("ground", { fill: palette.bg, ink: palette.fg })
 * export const raised = Surface.make(ground, {
 *   label: "raised",
 *   fill: { rest: color.raised, [Cond.forcedColors]: Css.system("Canvas") },
 *   ink: color.fg,
 * })
 * const solid = Surface.own({ label: "solid", fill: { rest: tone.base, [hover]: tone.hover }, ink: tone.on })
 * const separator = Surface.decor({ fill: color.border })
 * const item = Look.make({ on: [raised], color: color.fg })
 * export const page = Surface.page(ground) // the class of <html>
 * ```
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type * as Contrast from "./Contrast.ts";
import type { Alpha, Value } from "./Css.ts";
import type * as Forced from "./Forced.ts";
import type { CompareNumber, Plain } from "./internal/decimal.ts";
import type { Fields, Slot } from "./internal/look.ts";
import type { Marked } from "./internal/mark.ts";
import type { Constructed } from "./internal/table.ts";
import type { Name, Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import * as Cond from "./Cond.ts";
import * as Css from "./Css.ts";
import { type Branched, type Entry, expanding, isBranched } from "./internal/branches.ts";
import { inconsistent, literals } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { drawnAs, roleOf, roles } from "./internal/forced.ts";
import { keyframesOf } from "./internal/keyframes.ts";
import { fromFields, fromSlots, heldBy, lookOf, merged } from "./internal/look.ts";
import { running } from "./internal/makers.ts";
import {
  becauseOf,
  decorUnread,
  groundMade,
  putStatement,
  putSurface,
  surfaceId,
  SurfaceTypeId,
  unknownName,
  unnamed,
} from "./internal/statement.ts";
import { opaquePaint } from "./internal/table.ts";
import { framed, framesOf, isComposed, Ref } from "./internal/value.ts";
import * as Motion from "./Motion.ts";
import * as Token from "./Token.ts";

/**
 * A ground: the page's surface, and the group of its two tokens.
 *
 * @since 0.1.0
 * @category models
 */
export type Ground<G extends string, F, I> = Token.Group<
  G,
  { readonly fill: F; readonly ink: I }
> & { readonly [SurfaceTypeId]: G };

/**
 * @since 0.1.0
 * @category models
 */
export declare namespace Ground {
  /** Any ground. */
  export type Any = Token.Group.Any & {
    readonly [SurfaceTypeId]: string;
    readonly fill: Value<"color", string>;
    readonly ink: Value<"color", string>;
  };
}

/**
 * What made a surface: `"page"` is `<html>`'s ground, `"region"` a surface what lies on the page
 * may lie on, `"own"` a control's fill, `"decor"` a fill that holds no text, `"clear"` none, and
 * `"text"` text painted in one color.
 *
 * @since 0.1.0
 * @category models
 */
export type Kind = "page" | "region" | "own" | "decor" | "clear" | "text";

/**
 * The statement a surface's look carries in its fields as `surface`: what made it, and its label.
 * It emits no CSS. `Style.on` reads it of an element the engine colors, and `Style.htmlClass` of
 * `<html>`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Brand<out K extends Kind, out L extends string> {
  readonly "~strict-css/Surface/kind": K;
  readonly "~strict-css/Surface/label": L;
}

/**
 * A surface an element may lie on: a look that paints a fill and an ink, of the fields `F`, whose
 * `surface` brand holds its label. It holds its id under the key of a surface: the hash of its
 * definition as written, which `on` names it by.
 *
 * @since 0.1.0
 * @category models
 */
export type Surface<F> = Look.Look<F> & { readonly [SurfaceTypeId]: string };

/**
 * Any surface an element may lie on by name, or a ground.
 *
 * @since 0.1.0
 * @category models
 */
export type Any = { readonly [SurfaceTypeId]: string };

/**
 * What an element lies on where nothing is known of it but that it is opaque: a photo, a color
 * the page computes.
 *
 * @since 0.1.0
 * @category models
 */
export interface Unknown {
  readonly [SurfaceTypeId]: typeof unknownName;
}

/**
 * The surfaces an element lies on, as a look's `on` field takes them.
 *
 * @since 0.1.0
 * @category models
 */
export type On = readonly [Any, ...ReadonlyArray<Any>] | Unknown;

// The characters of a text, one a member.
type Chars<
  S extends string,
  A extends ReadonlyArray<string> = [],
> = S extends `${infer H}${infer T}` ? Chars<T, [...A, H]> : A;

// A hex color whose alpha is not `f` or `ff`.
type SeeThroughHex<V extends string> =
  Chars<V> extends readonly ["#", string, string, string, infer A]
    ? A extends "f" | "F"
      ? false
      : true
    : Chars<V> extends readonly [
          "#",
          string,
          string,
          string,
          string,
          string,
          string,
          infer A,
          infer B,
        ]
      ? `${A & string}${B & string}` extends "ff" | "FF" | "fF" | "Ff"
        ? false
        : true
      : false;

// A literal that lets what is under it show: `transparent`, a hex color of an alpha below its
// last step, a color whose constructor was given a literal alpha below 1.
type SeeThrough<V> = V extends "transparent"
  ? true
  : V extends string
    ? SeeThroughHex<V>
    : V extends { readonly "~Alpha": infer A }
      ? A extends number
        ? number extends A
          ? false
          : A extends 1
            ? false
            : true
        : false
      : false;

/**
 * What a region's fill takes: a fill that is opaque in every branch. A literal that is not is a
 * type error; a composed value is held by the build.
 *
 * @since 0.1.0
 * @category models
 */
export type Opaque<V> =
  true extends SeeThrough<Look.Leaves<V>>
    ? Wrong<"a surface's fill is opaque: what lies on it is checked over its fill alone, and this one lets what is under it show">
    : unknown;

// A surface's theme: tokens alone, as `Token.theme` makes them, as the run holds it (round c2:
// the types took a look of other keys).
type ThemeOnly<F> = [Exclude<keyof F, `--${string}`>] extends [never]
  ? unknown
  : Wrong<"a surface's theme is Token.theme(group, values) of tokens other than the ground's">;

// A ground's name, as a group's is spelt and as the run holds it (round c2: "a-b" and "a_b"
// were taken by the types alone).
type Named<N extends string> = Name<N, "a surface's name">;

// A surface's label, spelt as a name is: it is only what a sentence names the surface by.
type Labelled<L extends string> = Name<L, "a surface's label">;

// What `Look.make` says of the fields `R`, with the keys a constructor writes taken, at `K`.
type Said<R, K extends keyof R, W extends string = Constructed> =
  Look.Checked<R, W> extends infer C ? (K extends keyof C ? C[K] : C) : never;

// A value at rest: where no branch holds, the engine would draw its own (S2).
type Rests<V, What extends string> =
  undefined extends Look.AtRest<V>
    ? Wrong<`a surface's ${What} has a value at rest: where no branch holds, the engine draws its own`>
    : unknown;

// What a color of text takes, and a fill.
type Ink<V> = Said<{ readonly color: V }, "color">;

// A surface's ink is read over its fill: a keyword of the color around it or of the engine's is
// none the build reads there (round gemini1: the types offered inherit and unset, which the build
// refused, SC113). A fill that paints nothing in any cell draws the color around it where it lies,
// which the build reads (an input inside a field's frame).
type OwnInk<V, F> = [Exclude<Look.Leaves<F>, "transparent">] extends [never]
  ? Ink<V>
  : PaintedInk<V>;

type PaintedInk<V> = [
  Extract<
    Look.Leaves<V>,
    | "inherit"
    | "unset"
    | "initial"
    | "revert"
    | "revert-layer"
    | "revert-rule"
    | "currentColor"
    | "currentcolor"
  >,
] extends [never]
  ? Ink<V>
  : Wrong<'a surface\'s ink is read over the fill it paints, so it is a color of its own: write a color, as hex ("#0068d6") or made by Css.rgb, Css.oklch, Css.mix and Css.lightDark'>;

type Fill<V> = Said<{ readonly backgroundColor: V }, "backgroundColor">;

// What a placeholder adds to a surface's fields: its color, at full opacity.
type Placeheld<P> = [P] extends [never]
  ? unknown
  : { readonly "::placeholder": { readonly color: P; readonly opacity: 1 } };

const spelt = (where: string, name: string, what = "name"): string => {
  if (!Predicate.isString(name) || !/^[a-z][\dA-Za-z]{0,255}$/.test(name)) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: `A ${what} is at most 256 letters and digits, a lowercase letter first.`,
    });
  }

  return name;
};

// A surface's label, where one is given: spelt as a name is.
const labelOf = (where: string, values: { readonly label?: string }): string | undefined =>
  // A cast may hand any label: `spelt` reads it again.
  values.label === undefined ? undefined : spelt(`${where}: label`, values.label, "label");

// The keys the constructors of this module write that a look does not.
const fills: ReadonlySet<string> = new Set<Constructed>([
  "backgroundAttachment",
  "backgroundBlendMode",
  "backgroundClip",
  "backgroundColor",
  "backgroundImage",
  "backgroundOrigin",
  "backgroundPosition",
  "backgroundRepeat",
  "backgroundSize",
  "colorScheme",
]);

const unmarked = (): never => {
  throw new InvalidValue({
    where: "Surface",
    value: "a mark",
    takes: "A surface is marked by Look.merge with the look that holds the mark.",
  });
};

// The keys a decor writes past what a look takes, in any form: it holds no text.
const decorWrites: ReadonlySet<string> = new Set([...fills, "opacity", "filter", "mixBlendMode"]);

// The keys a surface writes with its pair under forced colors: its ink is text in a system color.
const inked: ReadonlySet<string> = new Set([...fills, "color"]);

// The look of some fields a constructor of this module writes, past what a look writes.
const painted = (where: string, fields: Fields, writes: ReadonlySet<string> = inked) =>
  fromFields(where, fields, unmarked, writes);

// The statement of what made a surface, by its id, and its label for a sentence.
const statementOf = (id: string, label?: string): Slot => ({
  id: "surface",
  holds: [],
  key: "",
  property: [],
  pseudo: "",
  statement: "surface",
  field: { branches: [{ lits: [], value: label === undefined ? [id] : [id, label] }], reads: [] },
});

// A surface's fill and ink hold where no branch does: the engine's would be drawn there.
const rested = (where: string, slots: ReadonlyMap<string, Slot>, ids: ReadonlyArray<string>) => {
  for (const id of ids) {
    const field = slots.get(id)?.field;

    if (field !== undefined && !field.branches.some((branch) => branch.lits.length === 0)) {
      throw new InvalidValue({
        where: `${where}: ${id === "color" ? "ink" : "fill"}`,
        value: "a value under conditions alone",
        takes:
          "A surface's fill and ink have a value at rest: where no branch holds, the engine draws its own.",
      });
    }
  }
};

/**
 * What a surface takes as `forced`: its text and fill under forced colors, `Forced.pair(role)`,
 * or pairs by condition of the element.
 *
 * @since 0.1.0
 * @category models
 */
export type ForcedPair =
  | Forced.Pair
  | { readonly rest: Forced.Pair; readonly [condition: string]: Forced.Pair | ForcedPair };

// The system color a side of a pair draws, by the pair's conditions: `0` is the text, `1` the
// fill.
const sideOf = (where: string, given: ForcedPair, side: 0 | 1): Entry => {
  const role = roleOf(given);

  if (role !== undefined) return drawnAs(roles[role][side]);

  // A cast may hand any value: the run reads the pairs by condition again.
  if (!Predicate.isObject(given) || Array.isArray(given) || !Predicate.hasProperty(given, "rest")) {
    throw new InvalidValue({
      where: `${where}: forced`,
      value: shown(given),
      takes:
        "It takes Forced.pair(role), or pairs by condition with a rest: { rest: Forced.pair(role), [condition]: Forced.pair(role) }.",
    });
  }

  const sides: Record<string, Entry> = {};

  for (const [name, inside] of Object.entries(given)) sides[name] = sideOf(where, inside, side);

  return sides;
};

// A pair not drawn on Canvas, given at rest, for a fill clear at rest and painted under a
// condition (`pairedAtRest`).
type PairedAtRest<F, X> =
  X extends Forced.Pair<infer R>
    ? R extends "canvas" | "link" | "inactive"
      ? unknown
      : F extends { readonly rest: infer Rv }
        ? Rv extends "transparent"
          ? Wrong<PairedAtRestSaid>
          : Rv extends string
            ? SeeThroughHex<Rv> extends true
              ? Wrong<PairedAtRestSaid>
              : unknown
            : Rv extends Alpha<infer A>
              ? A extends 1
                ? unknown
                : Wrong<PairedAtRestSaid>
              : unknown
        : unknown
    : unknown;

type PairedAtRestSaid =
  'a fill clear at rest and painted under a condition marks a state: a pair at rest draws every state in it under forced colors. Give the pair by the fill\'s conditions, { rest: Forced.pair("canvas"), [condition]: Forced.pair(role) }';

// The roles that draw on the page's Canvas: a surface of one is drawn as the page is.
const onCanvas: ReadonlyArray<string> = ["canvas", "link", "inactive"];

// A fill clear at rest, by its text: transparent, a hex with an alpha below 1, or `Css.alpha` of
// an alpha below 1 written as a number (round c2: `Css.alpha("#000000", 0)` was taken).
const clearText = (value: Entry | undefined): boolean => {
  if (value === "transparent") return true;

  if (Predicate.isString(value)) {
    return /^#(?:[\da-f]{3}[\da-e]|[\da-f]{6}(?:[\da-f][\da-e]|[\da-e][\da-f]))$/i.test(value);
  }

  const text =
    value !== undefined && !isBranched(value) && isComposed(value)
      ? value.tree.filter(Predicate.isString).join("")
      : "";

  const alpha = /^alpha\(from .*\/(-?\d*\.?\d+)\)$/.exec(text)?.[1];

  return alpha !== undefined && Number(alpha) < 1;
};

/**
 * Refuses a pair not drawn on Canvas, given at rest, for a fill that is clear at rest and painted
 * under a condition: under forced colors it draws every state in the pair's fill, so the state
 * the fill marks is not seen (round c1: every option of a list drawn in Highlight). The pair is
 * given by the fill's conditions.
 */
const pairedAtRest = (where: string, fill: Entry, forced: ForcedPair | undefined): void => {
  const role = forced === undefined ? undefined : roleOf(forced);

  if (role === undefined || onCanvas.includes(role) || !isBranched(fill)) return;

  if (!clearText(fill["rest"])) return;

  throw new InvalidValue({
    where: `${where}: forced`,
    value: `Forced.pair(${JSON.stringify(role)}) at rest`,
    takes: `A fill clear at rest and painted under a condition marks a state: a pair at rest draws every state in it under forced colors. Give the pair by the fill's conditions, { rest: Forced.pair("canvas"), [condition]: Forced.pair(${JSON.stringify(role)}) }.`,
  });
};

// A value by condition as its branches: the literals of each, and its value.
const branchesOf = (
  value: Entry,
  path: ReadonlyArray<string> = [],
): ReadonlyArray<readonly [ReadonlyArray<string>, Entry]> => {
  if (!isBranched(value)) return [[path, value]];

  const own: Branched = value;

  return Object.entries(own).flatMap(([name, inside]) =>
    branchesOf(inside, name === "rest" ? path : [...path, ...literals(name)]),
  );
};

// A field with the side of a pair under forced colors: each branch of the field, and under forced
// colors with each branch of it and of the pair, the pair's color of the branch that says most.
// Every two branches that overlap then meet in a branch of both.
const withForced = (value: Entry, forced: Entry): Entry => {
  const own = branchesOf(value);
  const pair = branchesOf(forced);

  const keyOf = (lits: ReadonlyArray<string>): string =>
    lits.length === 0 ? "rest" : [...new Set(lits)].sort().join("&");

  const out: Record<string, Entry> = {};

  for (const [lits, written] of own) out[keyOf(lits)] = written;

  for (const [lits] of own) {
    for (const [taken] of pair) {
      const all = [...new Set([...lits, ...taken, "@forced-colors"])].sort();

      if (inconsistent(all) !== undefined) continue;

      // The pair's branch that holds there and says most.
      const [, drawn] = pair
        .filter(([each]) => each.every((literal) => all.includes(literal)))
        .reduce((most, each) => (each[0].length > most[0].length ? each : most));

      out[keyOf(all)] = drawn;
    }
  }

  return out;
};

// The fields of a surface's look: its fill and ink, its placeholder's color where it has one,
// and what else the constructor writes beside them.
const fieldsOf = (
  fill: Entry,
  ink: Entry,
  placeholder: Entry | undefined,
  more: Readonly<Record<string, Entry | Marked>>,
): Fields => {
  const colors = { ...more, backgroundColor: fill, color: ink };

  return placeholder === undefined
    ? colors
    : { ...colors, "::placeholder": { color: placeholder, opacity: 1 } };
};

// The key a group holds its id under, as `Token.vars` sets it.
const groupTypeId = "~strict-css/Token";

/**
 * Makes a ground: the page's surface, whose fill and ink are the defaults of a group of two
 * tokens of the name given. A region the app makes sets both.
 *
 * @since 0.1.0
 * @category constructors
 */
export const ground = <const G extends string, const F, const I>(
  name: G & Named<G>,
  colors: {
    readonly fill: F & Token.Default<"fill", F> & Opaque<F>;
    readonly ink: I & Token.Default<"ink", I>;
  },
): Ground<G, F, I> => {
  const group = spelt("Surface.ground", name);

  // SAFETY: `Token.Default` holds each default to what `Token.vars` holds it to, which reads
  // both again when the style module runs. The mark names `Surface.ground` in the group's
  // definition: an app's `Token.vars` group of the same tokens is another group, whose theme
  // does not reach the ground (round tokens1).
  const tokens: Token.Group.Any = Token.vars(
    group as never,
    {
      fill: colors.fill,
      ink: colors.ink,
      [groundMade]: true,
    } as never,
  );

  const at = new Error("at");
  // A ground's id is its group's: the label and a hash of the group's definition.
  const held = Predicate.hasProperty(tokens, groupTypeId) ? tokens[groupTypeId] : undefined;
  const id = Predicate.isString(held) ? held : group;

  putSurface({
    id,
    label: group,
    group: id,
    fill: { branches: [{ lits: [], value: [Ref.Var({ id: `${id}.fill` })] }], reads: [] },
    ink: { branches: [{ lits: [], value: [Ref.Var({ id: `${id}.ink` })] }], reads: [] },
    themes: new Map(),
    kind: "ground",
    placeholder: undefined,
    scheme: undefined,
    stack: at.stack,
    module: running(),
  });

  // SAFETY: a ground is its group's tokens, and its id under the key of a surface.
  return Object.freeze({ ...tokens, [SurfaceTypeId]: id }) as never;
};

// A ground's tokens as a group `Token.theme` takes: the same, less the key of a surface.
const groupOf = (where: string, given: Ground.Any): Token.Group.Any => {
  if (!Predicate.isObject(given) || !Predicate.hasProperty(given, SurfaceTypeId)) {
    throw new InvalidValue({
      where,
      value: shown(given),
      takes: "It takes a ground made by Surface.ground.",
    });
  }

  const { [SurfaceTypeId]: _ground, ...tokens } = given;

  // SAFETY: the rest of a ground is the group `Token.vars` made.
  return tokens as never;
};

const slotsOf = (look: Look.Any): ReadonlyArray<Slot> => [
  ...heldBy("Surface", look).slots.values(),
];

// A surface's scheme, as given: one of two words, or none. A program the types do not hold may
// give another word.
const schemeOf = (where: string, given: string | undefined): "light" | "dark" | undefined => {
  if (given === undefined || given === "light" || given === "dark") return given;

  throw new InvalidValue({
    where: `${where}: scheme`,
    value: shown(given),
    takes: 'It takes "light" or "dark": the one scheme the surface draws in.',
  });
};

// A region is made of a ground: a surface of another kind has no tokens a region themes (round
// neon M9: the types said only that a property was missing of it).
type GroundOnly<V> = V extends Ground.Any
  ? unknown
  : Wrong<"Surface.make takes a ground made by Surface.ground, whose fill the region themes: a region of another surface's fill is a region of its ground">;

type AsGround<V> = V extends Ground.Any ? V : never;

/**
 * Makes a region of a ground: a look that paints `fill` with `ink` on it and themes the ground's
 * `fill` on its element, so what lies on it reads its fill. Every element that names no `on` is
 * read over every region and the ground, in each state of the region's fill (`{ rest, [hover] }`).
 *
 * `theme` themes other tokens there, for what lies on it alone; the build checks what lies on it
 * with them. `scheme` holds one scheme on it: the build reads it, and what lies on it, in that
 * scheme alone, whichever scheme the page is in: in an app of the other scheme alone (the
 * plugin's option `schemes`) it is a region of this one. `placeholder` colors the placeholder of
 * an input drawn with it.
 *
 * Its fill is opaque: a literal that is not is a type error, and a composed one is refused by the
 * build (`SurfaceMisdrawn`). An ink below 4.5:1 over the fill is refused as low contrast
 * (`LowContrast`).
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <
  V extends Ground.Any | Look.Any,
  const L extends string,
  const F,
  const I,
  const T extends Look.Any = Look.Look,
  const S extends "light" | "dark" = never,
  const P = never,
>(
  ground: V & GroundOnly<V>,
  values: {
    readonly label?: L & Labelled<L>;
    readonly fill: F & Opaque<F> & Rests<F, "fill">;
    readonly ink: I & Rests<I, "ink">;
    readonly theme?: T & ThemeOnly<Look.FieldsOf<T>>;
    readonly scheme?: S;
    readonly placeholder?: P & Ink<P>;
    readonly forced?: ForcedPair;
  } & Token.Theme<AsGround<V>, { readonly fill: F; readonly ink: I }>,
): Surface<
  {
    readonly [K in `--${Token.Group.Name<AsGround<V>>}.fill`]: Token.Assigned<
      Token.Group.Name<AsGround<V>>,
      F
    >;
  } & {
    readonly backgroundColor: AsGround<V>["fill"];
    readonly color: I;
    readonly surface: Brand<"region", L>;
  } & ([S] extends [never] ? unknown : { readonly colorScheme: S }) &
    Placeheld<P> &
    Look.FieldsOf<T>
> => {
  const label = labelOf("Surface.make", values);
  // SAFETY: the types hold the ground to one; `groupOf` refuses what is none.
  const grounded = ground as Ground.Any;
  const group = groupOf("Surface.make", grounded);
  const groupName = grounded[SurfaceTypeId];

  // Under forced colors the pair's fill and text, where the surface has one.
  const forced = values.forced;

  // SAFETY: the types hold the fill to a value at rest; a cast may hand any, read as one here.
  pairedAtRest("Surface.make", values.fill as Entry, forced);

  // SAFETY: the types hold the fill and ink to their keys' values; `fromFields` reads each again.
  const fill: Entry =
    forced === undefined
      ? (values.fill as Entry)
      : withForced(values.fill as Entry, sideOf("Surface.make", forced, 1));

  // SAFETY: as the fill.
  const ink: Entry =
    forced === undefined
      ? (values.ink as Entry)
      : withForced(values.ink as Entry, sideOf("Surface.make", forced, 0));

  // SAFETY: `Token.Theme` holds the fill to its token, as `Token.theme` does; it reads it again.
  const themed = Token.theme(group as never, { fill } as never);

  const scheme = schemeOf("Surface.make", values.scheme);

  // The ink is the element's color, which what lies on it inherits; no element reads it as a
  // token, so it is no theme, and no class more. The scheme is the surface's own key: what lies
  // on it reads `light-dark()` in it.
  // SAFETY: a ground's fill is a color, `Token.Theme` holds the ink to the ground's ink and the
  // types the placeholder to a color; `fromFields` reads each again.
  const paint = painted(
    "Surface.make",
    fieldsOf(
      (ground as Ground.Any).fill as never,
      ink as never,
      values.placeholder as never,
      scheme === undefined ? {} : { colorScheme: scheme },
    ),
  );

  const own = values.theme === undefined ? [] : slotsOf(values.theme);
  const ownThemes = own.filter((slot) => slot.id.startsWith("--"));

  if (
    own.length !== ownThemes.length ||
    ownThemes.some((slot) => slot.id.startsWith(`--${groupName}.`))
  ) {
    throw new InvalidValue({
      where: "Surface.make: theme",
      value: `a look that sets ${own.map((slot) => slot.id).join(", ")}`,
      takes: `It takes a theme of tokens other than the ground's, as Token.theme makes: fill and ink are the surface's own.`,
    });
  }

  const written = merged("Surface.make", [heldBy("Surface.make", themed), paint, fromSlots(own)]);

  const field = (token: string) =>
    written.slots.get(`--${groupName}.${token}`)?.field ?? { branches: [], reads: [] };

  rested("Surface.make", written.slots, [`--${groupName}.fill`, "color"]);

  const definition = {
    group: groupName,
    fill: field("fill"),
    ink: written.slots.get("color")?.field ?? { branches: [], reads: [] },
    themes: new Map(ownThemes.map((slot) => [slot.id, slot.field])),
    kind: "region",
    placeholder: written.slots.get("::placeholder.color")?.field,
    scheme,
  } as const;

  const id = surfaceId(definition, undefined);

  putSurface({ ...definition, id, label, stack: new Error("at").stack, module: running() });

  // A surface is its look, with its id under the key of a surface for `on` to read.
  return lookOf(merged("Surface.make", [written, fromSlots([statementOf(id, label)])]), [
    SurfaceTypeId,
    id,
  ]);
};

/**
 * Makes a control's own fill: a look that paints `fill` with `ink`, the color of the control's
 * text, which its icon and label inherit. The fill may change by the control's state, and may
 * let what is under it show (`"transparent"` at rest, a tint under the pointer): its ink is read
 * over the fill composited over each region the control may lie on.
 *
 * An own surface is no region: an element that sets its own color inside it names it in `on`,
 * and is read over its fill there. `contrast` says what its colors draw, as a look's field does.
 *
 * @since 0.1.0
 * @category constructors
 */
export const own = <
  const L extends string,
  const F,
  const I,
  const P = never,
  const C = never,
  const X extends ForcedPair = never,
>(values: {
  readonly label?: L & Labelled<L>;
  readonly fill: F & Fill<F> & Rests<F, "fill">;
  readonly ink: I & OwnInk<I, F> & Rests<I, "ink">;
  readonly placeholder?: P & Ink<P>;
  readonly contrast?: C & Said<{ readonly contrast: C }, "contrast">;
  readonly forced?: X & PairedAtRest<F, X>;
}): Surface<
  {
    readonly backgroundColor: F;
    readonly color: I;
    readonly surface: Brand<"own", L>;
  } & Placeheld<P> &
    ([C] extends [never] ? unknown : { readonly contrast: C })
> => {
  const label = labelOf("Surface.own", values);

  const forced = values.forced;

  // SAFETY: the types hold the fill to a value at rest; a cast may hand any, read as one here.
  pairedAtRest("Surface.own", values.fill as Entry, forced);

  // SAFETY: the types hold each value to its key's; `fromFields` reads each again.
  const paint = painted(
    "Surface.own",
    fieldsOf(
      (forced === undefined
        ? values.fill
        : withForced(values.fill as Entry, sideOf("Surface.own", forced, 1))) as never,
      (forced === undefined
        ? values.ink
        : withForced(values.ink as Entry, sideOf("Surface.own", forced, 0))) as never,
      values.placeholder as never,
      values.contrast === undefined ? {} : { contrast: values.contrast as never },
    ),
  );

  rested("Surface.own", paint.slots, ["backgroundColor", "color"]);
  const none = { branches: [], reads: [] };

  const definition = {
    group: "",
    fill: paint.slots.get("backgroundColor")?.field ?? none,
    ink: paint.slots.get("color")?.field ?? none,
    themes: new Map(),
    kind: "own",
    placeholder: paint.slots.get("::placeholder.color")?.field,
    scheme: undefined,
  } as const;

  const id = surfaceId(definition, paint.slots.get("contrast")?.field);

  putSurface({ ...definition, id, label, stack: new Error("at").stack, module: running() });

  // A surface is its look, with its id under the key of a surface for `on` to read.
  return lookOf(merged("Surface.own", [paint, fromSlots([statementOf(id, label)])]), [
    SurfaceTypeId,
    id,
  ]);
};

// The fields of a decor, by the longhand each writes.
const decorKeys = {
  fill: "backgroundColor",
  image: "backgroundImage",
  position: "backgroundPosition",
  size: "backgroundSize",
  repeat: "backgroundRepeat",
  attachment: "backgroundAttachment",
  origin: "backgroundOrigin",
  clip: "backgroundClip",
  blend: "backgroundBlendMode",
  opacity: "opacity",
  filter: "filter",
  mixBlend: "mixBlendMode",
} as const;

type DecorKeys = typeof decorKeys;

const isDecorKey = (name: string): name is keyof DecorKeys => Object.hasOwn(decorKeys, name);

/**
 * What `Surface.decor` takes: each field the longhand it writes takes, by condition too.
 *
 * @since 0.1.0
 * @category models
 */
export type DecorFields = { readonly [K in keyof DecorKeys]?: Look.Field<DecorKeys[K]> };

// A decor's fields as a look's: each under the longhand it writes.
type AsLook<F> = { readonly [K in keyof F as K extends keyof DecorKeys ? DecorKeys[K] : K]: F[K] };

// The keys a look takes in narrow forms, which a decor takes in any.
type DecorOnly = "opacity" | "filter" | "mixBlendMode";

// Text clipped to a background, which a decor never holds.
type ClipsText<V> = [Extract<Look.Leaves<V>, `${string}text${string}`>] extends [never]
  ? false
  : true;

type DecorChecked<F> =
  Look.Checked<AsLook<F>, Constructed | DecorOnly> extends infer C
    ? {
        readonly [K in keyof F]: K extends keyof DecorKeys
          ? K extends "clip"
            ? ClipsText<F[K]> extends true
              ? Wrong<"text clipped to a background has no single color to check: Surface.textFill paints it in one">
              : DecorKeys[K] extends keyof C
                ? C[DecorKeys[K]]
                : C
            : DecorKeys[K] extends keyof C
              ? C[DecorKeys[K]]
              : C
          : Wrong<`"${K & string}" is no field of a decor: it takes fill, image, position, size, repeat, attachment, origin, clip, blend, opacity, filter and mixBlend`>;
      } extends infer D
      ? {
          readonly [K in keyof D]: Look.ByPointer<F[K & keyof F]> extends true
            ? DecorShown<K, Look.Leaves<F[K & keyof F]>> extends true
              ? D[K]
              : Wrong<DecorPointed>
            : D[K];
        }
      : never
    : never;

// An icon or an image shown under the pointer alone is content shown by hover: `Reveal.onHover`
// writes that, and shows it under focus and where the device cannot hover too.
type DecorPointed =
  "a decor branched by the pointer is drawn in every branch: an opaque fill, an image that is not none, an opacity of 0.5 or more and a filter of no opacity or blur. One shown by the pointer alone is written by Reveal.onHover(look, { focus, touch })";

// What a decor branched by the pointer draws in every branch: `true` where no value hides it.
type DecorShown<K, W> = K extends "fill"
  ? false extends Look.Opaque<W>
    ? false
    : true
  : K extends "image"
    ? "none" extends W
      ? false
      : true
    : K extends "opacity"
      ? false extends HalfOrMore<W>
        ? false
        : true
      : K extends "filter"
        ? [Extract<Look.FilterSteps<W>, "opacity" | "blur" | "unknown">] extends [never]
          ? true
          : false
        : false;

type HalfOrMore<W> = W extends number
  ? `${W}` extends "1" | `0.${5 | 6 | 7 | 8 | 9}${string}`
    ? true
    : false
  : false;

// Each value of a field, by the branch it is under: a value at any depth.
const valuesOf = (value: Entry): ReadonlyArray<Entry> =>
  isBranched(value) ? Object.values<Entry>(value).flatMap(valuesOf) : [value];

// Whether a field's value is branched by the pointer, at any depth.
const pointed = (value: Entry): boolean =>
  isBranched(value) &&
  Object.entries<Entry>(value).some(([key, inner]) => key.includes(":hover") || pointed(inner));

// Whether a decor's field branched by the pointer draws it in every branch, as `DecorShown`.
const decorShown = (name: string, value: Entry): boolean => {
  const each = valuesOf(value);

  // A fill clear in some branch shows the decor by the pointer alone (round c3: transparent, and
  // Css.alpha(x, 0), at rest and opaque on hover). A token is read as drawn.
  if (name === "fill") {
    return each.every((one) =>
      opaquePaint(
        Predicate.isString(one)
          ? one
          : Predicate.hasProperty(one, "tree") && Array.isArray(one.tree)
            ? one.tree.filter(Predicate.isString).join("")
            : "",
      ),
    );
  }

  if (name === "image") return !each.includes("none");

  if (name === "opacity") return each.every((one) => Predicate.isNumber(one) && one >= 0.5);

  if (name === "filter") return !/\b(?:opacity|blur|url)\(/.test(JSON.stringify(each));

  return false;
};

/**
 * Makes a fill that holds no text, in it or on it: a scrim, a track, a separator, a thumb, an
 * image. It takes an image, any opacity, filter and blend, and states that nothing is read: the build reads none
 * of its colors, and no element lies on it, so none is read over it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const decor = <const F extends DecorFields>(
  values: [keyof F] extends [never]
    ? Wrong<"Surface.decor takes at least one of fill, image, position, size, repeat, attachment, origin, clip, blend, opacity, filter and mixBlend">
    : DecorChecked<F> extends infer C
      ? F & C
      : never,
): Look.Look<
  AsLook<F> & {
    readonly contrast: Contrast.Contrast<"nothing">;
    readonly surface: Brand<"decor", "decor">;
  }
> => {
  if (!Predicate.isObject(values) || Object.keys(values).length === 0) {
    throw new InvalidValue({
      where: "Surface.decor",
      value: shown(values),
      takes:
        "It takes an object of at least one of fill, image, position, size, repeat, attachment, origin, clip, blend, opacity, filter and mixBlend.",
    });
  }

  // SAFETY: the types hold each field to its longhand's values; `fromFields` reads each again.
  const written = values as Readonly<Record<string, Entry>>;

  const fields = Object.entries<Entry>(written).map(([name, value]) => {
    if (!isDecorKey(name)) {
      throw new InvalidValue({
        where: "Surface.decor",
        value: `the key ${JSON.stringify(name)}`,
        takes:
          "It takes fill, image, position, size, repeat, attachment, origin, clip, blend, opacity, filter and mixBlend.",
      });
    }

    const key = decorKeys[name];

    if (pointed(value) && !decorShown(name, value)) {
      throw new InvalidValue({
        where: `Surface.decor: ${name}`,
        value: shown(value),
        takes:
          "A decor branched by the pointer is drawn in every branch: an opaque fill, an image that is not none, an opacity of 0.5 or more and a filter of no opacity or blur. One shown by the pointer alone is written by Reveal.onHover(look, { focus, touch }).",
      });
    }

    if (key === "backgroundClip" && JSON.stringify(value).includes("text")) {
      throw new InvalidValue({
        where: "Surface.decor: clip",
        value: shown(value),
        takes:
          "Text clipped to a background has no single color to check: Surface.textFill paints it in one.",
      });
    }

    return [key, value] as const;
  });

  // SAFETY: the types hold each value to its longhand's; `fromFields` reads each again.
  const paint = painted(
    "Surface.decor",
    { ...Object.fromEntries(fields), contrast: decorUnread } as never,
    decorWrites,
  );

  return lookOf(merged("Surface.decor", [paint, fromSlots([statementOf(unnamed.decor)])]));
};

// The fields of a mask, by the longhand each writes.
const maskKeys = {
  image: "maskImage",
  clip: "maskClip",
  composite: "maskComposite",
  mode: "maskMode",
  origin: "maskOrigin",
  position: "maskPosition",
  repeat: "maskRepeat",
  size: "maskSize",
  borderSource: "maskBorderSource",
  borderSlice: "maskBorderSlice",
  borderWidth: "maskBorderWidth",
  borderOutset: "maskBorderOutset",
  borderRepeat: "maskBorderRepeat",
} as const;

type MaskKeys = typeof maskKeys;

const isMaskKey = (name: string): name is keyof MaskKeys => Object.hasOwn(maskKeys, name);

const maskWrites: ReadonlySet<string> = new Set(Object.values(maskKeys));

/**
 * What `Surface.mask` takes beside its reason: each field the longhand it writes takes, by
 * condition too.
 *
 * @since 0.1.0
 * @category models
 */
export type MaskFields = { readonly [K in keyof MaskKeys]?: Look.Field<MaskKeys[K]> };

// A mask's fields as a look's: each under the longhand it writes.
type AsMask<F> = {
  readonly [K in keyof F as K extends keyof MaskKeys ? MaskKeys[K] : never]: F[K];
};

// A mask of no field states a mask that cuts nothing (round gemini1: the types took it, and the
// module's run refused it).
type Masking<F> = [Extract<Exclude<keyof F, "because">, keyof MaskKeys>] extends [never]
  ? Wrong<"Surface.mask takes at least one field of a mask beside because: image, clip, composite, mode, origin, position, repeat, size or a border's">
  : unknown;

type MaskChecked<F> =
  Look.Checked<AsMask<F>, MaskKeys[keyof MaskKeys]> extends infer C
    ? {
        readonly [K in keyof F]: K extends "because"
          ? unknown
          : K extends keyof MaskKeys
            ? MaskKeys[K] extends keyof C
              ? C[MaskKeys[K]]
              : C
            : Wrong<`"${K & string}" is no field of a mask: it takes because, image, clip, composite, mode, origin, position, repeat, size and the border's source, slice, width, outset and repeat`>;
      }
    : never;

/**
 * A mask of what an element draws, and the reason it cuts nothing a reader needs, which the
 * build's report lists: an avatar cut back where the next one lies over it. The build reads no
 * mask: a mask that fades text the reader needs draws it at a contrast nothing checks (a gradient
 * mask of alpha 0.1 drew #111111 on white at 1.24:1). A scroller's faded edges are
 * `Surface.scrollFade`, which needs no statement, and a mask changes by no keyframes but its.
 *
 * ```ts
 * Surface.mask({
 *   because: "it cuts the edge of an avatar the next one lies over, and leaves its initials whole",
 *   image: { [Cond.within(stack)]: { rest: cut, [Cond.last]: "none" } },
 * })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const mask = <
  const B extends string,
  // No bound of the fields: of a value of another kind the compiler would infer the bound, whose
  // fields are optional, and say that of each.
  const F,
>(
  values: { readonly because: B & Forced.Because<B> } & F & MaskChecked<F> & Masking<F>,
): Look.Look<AsMask<F>> => {
  if (!Predicate.isObject(values)) {
    throw new InvalidValue({
      where: "Surface.mask",
      value: shown(values),
      takes: "It takes an object of because and the mask's fields.",
    });
  }

  const because = becauseOf("Surface.mask", values);

  // SAFETY: the types hold each field to its longhand's values; `fromFields` reads each again.
  const written = values as Readonly<Record<string, Entry>>;

  const fields = Object.entries<Entry>(written).flatMap(([name, value]) => {
    if (name === "because") return [];

    if (!isMaskKey(name)) {
      throw new InvalidValue({
        where: "Surface.mask",
        value: `the key ${JSON.stringify(name)}`,
        takes:
          "It takes because, image, clip, composite, mode, origin, position, repeat, size, borderSource, borderSlice, borderWidth, borderOutset and borderRepeat.",
      });
    }

    return [[maskKeys[name], value] as const];
  });

  if (fields.length === 0) {
    throw new InvalidValue({
      where: "Surface.mask",
      value: "no field of a mask",
      takes: "It takes at least one field of a mask beside because.",
    });
  }

  putStatement({ by: "Surface.mask", because, stack: new Error("at").stack });

  // SAFETY: the types hold each value to its longhand's; `fromFields` reads each again. The
  // statement is the report's: the mask's keys are written by this constructor alone, so a look
  // that holds one holds the statement, and two looks of one element may each hold a part of a
  // mask, as a recipe's base its image and a case its size.
  return lookOf(painted("Surface.mask", Object.fromEntries(fields) as never, maskWrites));
};

// Toward the end of an axis, in the direction a scroll's progress runs.
type Toward = "right" | "left" | "bottom" | "top";

const writingModes = [
  "horizontal-tb",
  "vertical-rl",
  "vertical-lr",
  "sideways-rl",
  "sideways-lr",
] as const;

type WritingMode = (typeof writingModes)[number];

// The stops of a mask along a scroll: whole at an end the scroller has reached, and fading at an
// end its content lies past. The 1px at each end lies outside the box, as the mask is drawn 1px
// past it, so an edge that is whole draws no faint line.
const fadeFrames = (to: Toward, size: Value<"length">) => {
  const between = Css.linearGradient(
    to,
    ["transparent", "1px"],
    ["#000", size],
    ["#000", Css.minus("100%", size)],
    ["transparent", Css.minus("100%", "1px")],
  );

  const id = framesOf(
    keyframesOf(
      "Surface.scrollFade",
      {
        "0%": {
          maskImage: Css.linearGradient(
            to,
            ["#000", Css.minus("100%", size)],
            ["transparent", Css.minus("100%", "1px")],
          ),
        },
        "1%": { maskImage: between },
        "99%": { maskImage: between },
        "100%": { maskImage: Css.linearGradient(to, ["transparent", "1px"], ["#000", size]) },
      },
      undefined,
      true,
    ),
  );

  if (id === undefined) {
    throw new InvalidValue({
      where: "Surface.scrollFade",
      value: shown(size),
      takes: "It takes a length for size.",
    });
  }

  // Under reduced motion the scroller draws no fade, and scrolls as it is: what
  // `Motion.keyframes(frames, { reduced: "none" })` writes.
  // SAFETY: the keyframes and their answer, as `Motion.keyframes` gives them.
  return expanding("Motion.keyframes", {
    rest: framed(id) as never,
    "@reduced-motion": "none",
  }) as never;
};

// The fade along the scroller's own scroll: its keyframes run from the start of the scroll to its
// end, and no longer than it.
const fading = (to: Toward, axis: "inline" | "block", size: Value<"length">) =>
  Motion.animate(fadeFrames(to, size), {
    duration: "1ms",
    fill: "both",
    easing: "linear",
    timeline: Css.scroll("self", axis),
  });

/**
 * What `Surface.scrollFade` draws: a mask of the scroller's box, which keyframes along its own
 * scroll change.
 *
 * @since 0.1.0
 * @category models
 */
export type ScrollFade<A extends "inline" | "block" = "inline" | "block"> = Look.Look<
  FadeFields<A>
>;

type FadeFields<A, W = never> = {
  readonly [
    K in
      | (A extends "inline" ? "overflowInline" : "overflowBlock")
      | ([W] extends [never] ? never : "writingMode")
  ]: K extends "writingMode" ? W : "auto";
} & {
  readonly maskClip: Motion.Written;
  readonly maskPosition: Motion.Written;
  readonly maskRepeat: Motion.Written;
  readonly maskSize: Motion.Written;
} & Motion.Animations<Motion.Keyframes<"maskImage", never, "none">, never, string>;

// How long a fade is: a length literal as JavaScript prints it, of at most 4rem, 4em or 64px. A
// longer fade covers text the reader cannot scroll out of it: one of 12rem on a box of 20rem drew
// black on white under 4.5:1 over four tenths of the box at every middle scroll (round
// leftovers1). The fade is also held to a quarter of the box from each edge where it is drawn.
type FadeSize<S> = S extends `${infer N}rem`
  ? FadeAtMost<N, "4">
  : S extends `${infer N}em`
    ? FadeAtMost<N, "4">
    : S extends `${infer N}px`
      ? FadeAtMost<N, "64">
      : false;

type FadeAtMost<N extends string, Most extends string> =
  Plain<N> extends true ? (CompareNumber<N, Most> extends 1 ? false : true) : false;

type FadeSized<S> = string extends S
  ? Wrong<"Surface.scrollFade's size is a length literal written in place: this one was widened to string">
  : FadeSize<S> extends true
    ? unknown
    : Wrong<"Surface.scrollFade's size is a length literal of at most 4rem, 4em or 64px, as JavaScript prints it, 1.5rem or 24px: a longer fade covers text the reader cannot scroll out of it">;

const fadeSize = /^(\d+(?:\.\d+)?)(rem|em|px)$/;

const fadeMask = (
  axis: "inline" | "block",
  writingMode: WritingMode | undefined,
  horizontal: boolean,
) => {
  // The mask is drawn 1px past the box at each end of the axis, whose image the keyframes change.
  // The element scrolls along its axis, so the reader can bring out what lies under an edge.
  const fields = {
    [axis === "inline" ? "overflowInline" : "overflowBlock"]: "auto",
    maskClip: "no-clip",
    maskPosition: horizontal ? Css.xy("-1px", 0) : Css.xy(0, "-1px"),
    maskRepeat: horizontal ? "repeat-y" : "repeat-x",
    maskSize: horizontal
      ? Css.xy(Css.plus("100%", "2px"), "100%")
      : Css.xy("100%", Css.plus("100%", "2px")),
  };

  // SAFETY: `fromFields` validates the mask longhands and writing mode.
  return painted(
    "Surface.scrollFade",
    (writingMode === undefined ? fields : { ...fields, writingMode }) as never,
    maskWrites,
  );
};

const fadeLook = (
  axis: "inline" | "block",
  writingMode: WritingMode | undefined,
  size: Value<"length">,
) => {
  const where = "Surface.scrollFade";
  const vertical = writingMode !== undefined && writingMode !== "horizontal-tb";
  const horizontal = (axis === "inline") !== vertical;
  const forward = writingMode === "sideways-lr" ? "top" : "bottom";
  const reverse = writingMode === "sideways-lr" ? "bottom" : "top";
  const block = writingMode?.endsWith("-rl") ? "left" : "right";

  // The engines that run an animation along a scroll: elsewhere a scroller fades no edge. Asked
  // where the style module that calls this runs, which holds the query's declaration.
  const timelines = Cond.supports("animationTimeline", Css.scroll(), { as: "scroll" });

  // SAFETY: the lists by condition `Motion.animations` takes, of animations `Motion.animate` made;
  // the run reads them again.
  const animations =
    axis === "inline"
      ? Motion.animations({
          [timelines]: {
            rest: [fading(vertical ? forward : "right", axis, size)],
            [Cond.rtl]: [fading(vertical ? reverse : "left", axis, size)],
          },
        } as never)
      : Motion.animations({
          [timelines]: [fading(vertical ? block : "bottom", axis, size)],
        } as never);

  const box = fadeMask(axis, writingMode, horizontal);

  return merged(where, [box, heldBy(where, animations)]);
};

/**
 * A scroller whose edges fade where its content lies past them: the end edge fades while there
 * is more to scroll toward it, the start edge once the scroller is scrolled from its start, and
 * neither where it has no more to scroll. The fade follows the scroll itself (a scroll-driven
 * animation of its mask), so what lies under a faded edge scrolls out of it whole: the build
 * knows the mask, and the element owes no statement. `axis` is the axis it scrolls along:
 * `"inline"` fades the start and the end of a line, turned over on a right-to-left element, and
 * `"block"` the block edges. Pass `writingMode` to set a vertical or sideways mode on the scroller and turn the mask with it. `size` is the length of each fade: a length literal of at
 * most 4rem, 4em or 64px, and never more than a quarter of the box where it is drawn.
 *
 * It writes the element's overflow along its axis, `auto`: a box the reader cannot scroll would
 * keep its end edge faded. A mask cuts the element's own focus ring, outside the box and inside it
 * (WebKit clips a mask to the border box), so an element with this look draws no ring of its own:
 * a scroller that takes focus is drawn with `Focus.delegated`, and its container with
 * `Focus.within`. An engine that runs no animation along a scroll, and a reader who asks for less
 * motion, see no fade.
 *
 * ```ts
 * const list = Look.merge(
 *   Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
 *   Look.make({ display: "flex" }),
 * )
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const scrollFade = <
  const A extends "inline" | "block",
  const S extends string,
  const W extends WritingMode = never,
>(options: {
  readonly axis: A;
  readonly size: S & FadeSized<S>;
  readonly writingMode?: W;
}): Look.Look<FadeFields<A, W>> => {
  const where = "Surface.scrollFade";

  if (!Predicate.isObject(options) || Array.isArray(options)) {
    throw new InvalidValue({
      where,
      value: shown(options),
      takes: 'It takes { axis, size }: "inline" or "block", and a length.',
    });
  }

  const extra = Object.keys(options).filter(
    (key) => key !== "axis" && key !== "size" && key !== "writingMode",
  );

  if (extra.length > 0) {
    throw new InvalidValue({
      where,
      value: `the key ${JSON.stringify(extra[0])}`,
      takes: "It takes axis, size and an optional writingMode.",
    });
  }

  const { axis, writingMode } = options;

  if (writingMode !== undefined && !writingModes.includes(writingMode)) {
    throw new InvalidValue({
      where,
      value: shown(writingMode),
      takes: "Use a writing mode from " + writingModes.join(", ") + ".",
    });
  }

  if (axis !== "inline" && axis !== "block") {
    throw new InvalidValue({
      where,
      value: shown(axis),
      takes: 'Its axis is "inline" or "block".',
    });
  }

  const given: unknown = options.size;
  const sized = Predicate.isString(given) ? fadeSize.exec(given) : null;
  const number = sized?.[1] ?? "";

  if (
    !Predicate.isString(given) ||
    sized === null ||
    String(Number(number)) !== number ||
    Number(number) > (sized[2] === "px" ? 64 : 4)
  ) {
    throw new InvalidValue({
      where: `${where}: size`,
      value: shown(given),
      takes:
        "It takes a length literal of at most 4rem, 4em or 64px, as JavaScript prints it, 1.5rem or 24px: a longer fade covers text the reader cannot scroll out of it.",
    });
  }

  // Never more than a quarter of the box from each edge, so that half of a small box is drawn
  // whole at any scroll.
  // SAFETY: a length and a percentage, which `min()` takes of a length; `Css.minus` reads it again.
  const size = Css.min(given as "1rem", "25%" as never) as Value<"length">;

  return lookOf(fadeLook(axis, writingMode, size));
};

/**
 * A fill of nothing, for an element the engine would fill (`button`, `dialog`): it paints
 * `transparent`, so the element lies on what is under it. Its text's color is the element's to
 * set.
 *
 * @since 0.1.0
 * @category constructors
 */
export const clear: Look.Look<{
  readonly backgroundColor: "transparent";
  readonly surface: Brand<"clear", "clear">;
}> = lookOf(
  merged("Surface.clear", [
    painted("Surface.clear", { backgroundColor: "transparent" }),
    fromSlots([statementOf(unnamed.clear)]),
  ]),
);

/**
 * Text painted in one color: what `background-clip: text` with a fill draws, which no look
 * writes. The glyphs are painted in `fill`, which is the text's color, read over what it lies on.
 *
 * @since 0.1.0
 * @category constructors
 */
export const textFill = <const F>(values: {
  readonly fill: F & Ink<F>;
}): Look.Look<{ readonly color: F; readonly surface: Brand<"text", "text"> }> =>
  lookOf(
    merged("Surface.textFill", [
      // SAFETY: the types hold the fill to what `color` takes; `fromFields` reads it again.
      painted("Surface.textFill", { color: values.fill as never }),
      fromSlots([statementOf(unnamed.text)]),
    ]),
  );

/**
 * The page's look for a ground: its fill and its ink, for the class of `<html>`. `scheme` holds
 * the page in one scheme, for a case of an app's own choice of scheme; the plugin's option
 * `schemes` states the schemes the app draws.
 *
 * @since 0.1.0
 * @category constructors
 */
export const page = <V extends Ground.Any, const S extends "light" | "dark" = never>(
  ground: V,
  options?: { readonly scheme?: S },
): Look.Look<
  {
    readonly backgroundColor: V["fill"];
    readonly color: V["ink"];
    readonly surface: Brand<"page", Token.Group.Name<V>>;
  } & ([S] extends [never] ? unknown : { readonly colorScheme: S })
> => {
  groupOf("Surface.page", ground);

  const scheme = schemeOf("Surface.page", options?.scheme);

  // SAFETY: a ground's tokens are colors, which both keys take.
  const paint = painted(
    "Surface.page",
    fieldsOf(
      ground.fill as never,
      ground.ink as never,
      undefined,
      scheme === undefined ? {} : { colorScheme: scheme },
    ),
  );

  return lookOf(merged("Surface.page", [paint, fromSlots([statementOf(unnamed.page)])]));
};

/**
 * What an element lies on where nothing is known of it but that it is opaque. Text there is
 * checked over the worst grey any backdrop can be.
 *
 * @since 0.1.0
 * @category constructors
 */
export const unknown: Unknown = Object.freeze({ [SurfaceTypeId]: unknownName });

/**
 * Whether a value is a surface an element may lie on by name, or a ground, made while styles
 * are built.
 *
 * @since 0.1.0
 * @category guards
 */
export const isSurface = (u: unknown): u is Any =>
  Predicate.hasProperty(u, SurfaceTypeId) &&
  Predicate.isString(u[SurfaceTypeId]) &&
  u[SurfaceTypeId] !== unknownName;
