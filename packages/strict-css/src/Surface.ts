/**
 * Surfaces: what an element's text lies on where its own fill lets what is under it show. The
 * build checks such text over each surface it may lie on (the `on` field of a look), and over
 * every surface the app makes where `on` names none.
 *
 * A ground is the page's surface and the group of two tokens, `fill` and `ink`, the page's: what
 * lies on a surface reads the fill it lies on as `ground.fill`, which every surface sets. A
 * surface is a look that paints its fill and its ink, which what lies on it inherits as its
 * color, and themes the ground's fill on its element.
 *
 * ```ts
 * import * as Surface from "@kutur-kit/strict-css/Surface"
 *
 * export const ground = Surface.ground("ground", { fill: palette.bg, ink: palette.fg })
 * export const raised = Surface.make(ground, {
 *   name: "raised",
 *   fill: { rest: color.raised, [Cond.forcedColors]: Css.system("Canvas") },
 *   ink: color.fg,
 * })
 * const item = Look.make({ on: [raised], color: color.fg, backgroundColor: color.hover })
 * export const page = Surface.page(ground) // the class of <html>
 * ```
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Value } from "./Css.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./internal/errors.ts";
import { fromSlots, heldBy, lookOf, merged, type Slot } from "./internal/look.ts";
import { putSurface, SurfaceTypeId, unknownName } from "./internal/statement.ts";
import { Ref } from "./internal/value.ts";
import * as LookModule from "./Look.ts";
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
 * A surface: a look that paints a fill and an ink and themes its ground's tokens with them.
 * `N` is its name, and `F` the look's fields.
 *
 * @since 0.1.0
 * @category models
 */
export type Surface<N extends string, F> = Look.Look<F> & { readonly [SurfaceTypeId]: N };

/**
 * Any surface, or a ground.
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
 * What a surface's fill takes: a fill that is opaque in every branch. A literal that is not is a
 * type error; a composed value is held by the build.
 *
 * @since 0.1.0
 * @category models
 */
export type Opaque<V> =
  true extends SeeThrough<Look.Leaves<V>>
    ? Wrong<"a surface's fill is opaque: what lies on it is checked over its fill alone, and this one lets what is under it show">
    : unknown;

// A name of a surface, as a group's is spelt.
type Named<N extends string> = N extends `${infer H}${string}`
  ? H extends Lowercase<H>
    ? H extends Uppercase<H>
      ? Wrong<"a surface's name starts with a lowercase letter">
      : unknown
    : Wrong<"a surface's name starts with a lowercase letter">
  : Wrong<"a surface has a name">;

const spelt = (where: string, name: string): string => {
  if (!Predicate.isString(name) || !/^[a-z][\dA-Za-z]{0,255}$/.test(name)) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: "A name is at most 256 letters and digits, a lowercase letter first.",
    });
  }

  return name;
};

/**
 * Makes a ground: the page's surface, whose fill and ink are the defaults of a group of two
 * tokens of the name given. A surface the app makes sets both.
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
  // both again when the style module runs.
  const tokens: Token.Group.Any = Token.vars(
    group as never,
    {
      fill: colors.fill,
      ink: colors.ink,
    } as never,
  );

  const at = new Error("at");

  putSurface({
    name: group,
    group,
    fill: { branches: [{ lits: [], value: [Ref.Var({ id: `${group}.fill` })] }], reads: [] },
    ink: { branches: [{ lits: [], value: [Ref.Var({ id: `${group}.ink` })] }], reads: [] },
    themes: new Map(),
    ground: true,
    scheme: undefined,
    stack: at.stack,
  });

  // SAFETY: a ground is its group's tokens, and its name under the key of a surface.
  return Object.freeze({ ...tokens, [SurfaceTypeId]: group }) as never;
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
const schemeOf = (given: string | undefined): "light" | "dark" | undefined => {
  if (given === undefined || given === "light" || given === "dark") return given;

  throw new InvalidValue({
    where: "Surface.make: scheme",
    value: shown(given),
    takes: 'It takes "light" or "dark": the one scheme the surface draws in.',
  });
};

/**
 * Makes a surface of a ground: a look that paints `fill` with `ink` on it and themes the ground's
 * `fill` on its element, so what lies on it reads its fill. `theme` themes other tokens
 * there, for what lies on it alone; the build checks what lies on it with them. `scheme` holds
 * one scheme on it, as `colorScheme` does: the build reads it, and what lies on it, in that
 * scheme alone, whichever scheme the page is in: in an app of the other scheme alone (the
 * plugin's option `schemes`) it is a region of this one.
 *
 * Its fill is opaque: a literal that is not is a type error, and a composed one is refused by the
 * build (`SurfaceNotOpaque`), as is an ink below 4.5:1 over the fill.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <
  V extends Ground.Any,
  const N extends string,
  const F,
  const I,
  const T extends Look.Any = Look.Look,
  const S extends "light" | "dark" = never,
>(
  ground: V,
  values: {
    readonly name: N & Named<N>;
    readonly fill: F & Opaque<F>;
    readonly ink: I;
    readonly theme?: T;
    readonly scheme?: S;
  } & Token.Theme<V, { readonly fill: F; readonly ink: I }>,
): Surface<
  N,
  {
    readonly [K in `--${Token.Group.Name<V>}.fill`]: Token.Assigned<Token.Group.Name<V>, F>;
  } & {
    readonly backgroundColor: V["fill"];
    readonly color: I;
    readonly surface: N;
  } & ([S] extends [never] ? unknown : { readonly colorScheme: S }) &
    Look.FieldsOf<T>
> => {
  const name = spelt("Surface.make", values.name);
  const group = groupOf("Surface.make", ground);
  const groupName = ground[SurfaceTypeId];

  // SAFETY: `Token.Theme` holds the fill to its token, as `Token.theme` does; it reads it again.
  const themed = Token.theme(group as never, { fill: values.fill } as never);

  const scheme = schemeOf(values.scheme);

  // The ink is the element's color, which what lies on it inherits; no element reads it as a
  // token, so it is no theme, and no class more. The scheme is the surface's own key: what lies
  // on it reads `light-dark()` in it.
  const colors = { backgroundColor: ground.fill, color: values.ink };

  // SAFETY: a ground's fill is a color, `Token.Theme` holds the ink to the ground's ink, and a
  // scheme is one of the two words `colorScheme` takes.
  const paint = LookModule.make(
    (scheme === undefined ? colors : { ...colors, colorScheme: scheme }) as never,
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

  const statement: Slot = {
    id: "surface",
    holds: [],
    key: "",
    property: [],
    pseudo: "",
    statement: "surface",
    field: { branches: [{ lits: [], value: [name] }], reads: [] },
  };

  const held = merged("Surface.make", [
    heldBy("Surface.make", themed),
    heldBy("Surface.make", paint),
    fromSlots([...own, statement]),
  ]);

  const field = (token: string) =>
    held.slots.get(`--${groupName}.${token}`)?.field ?? { branches: [], reads: [] };

  putSurface({
    name,
    group: groupName,
    fill: field("fill"),
    ink: held.slots.get("color")?.field ?? { branches: [], reads: [] },
    themes: new Map(ownThemes.map((slot) => [slot.id, slot.field])),
    ground: false,
    scheme,
    stack: new Error("at").stack,
  });

  const look: object = lookOf(held);

  // SAFETY: a surface is its look, with its name under the key of a surface for `on` to read.
  return Object.defineProperty(look, SurfaceTypeId, { value: name }) as never;
};

/**
 * The page's look for a ground: its fill and its ink, for the class of `<html>`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const page = <V extends Ground.Any>(
  ground: V,
): Look.Look<{ readonly backgroundColor: V["fill"]; readonly color: V["ink"] }> => {
  groupOf("Surface.page", ground);

  // SAFETY: a ground's tokens are colors, which both keys take.
  return LookModule.make({ backgroundColor: ground.fill, color: ground.ink } as never) as never;
};

/**
 * What an element lies on where nothing is known of it but that it is opaque. Text there is
 * checked over black and over white, the worst any backdrop can be.
 *
 * @since 0.1.0
 * @category constructors
 */
export const unknown: Unknown = Object.freeze({ [SurfaceTypeId]: unknownName });

/**
 * Whether a value is a surface or a ground made while styles are built.
 *
 * @since 0.1.0
 * @category guards
 */
export const isSurface = (u: unknown): u is Any =>
  Predicate.hasProperty(u, SurfaceTypeId) &&
  Predicate.isString(u[SurfaceTypeId]) &&
  u[SurfaceTypeId] !== unknownName;
