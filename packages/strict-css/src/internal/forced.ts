// What the constructors of `Forced` write and what `Surface` and `Focus` read of their values:
// the internals of the module, kept out of its exports so that it exports its constructors alone.

import type { ForcedSystemColor, Value } from "../Css.ts";
import type { Edge, Name, Pair, Role } from "../Forced.ts";
import type { Entry } from "./branches.ts";

import * as Predicate from "effect/Predicate";

import { compose, forcedSystemColors } from "./value.ts";

/** The key a pair holds its role under. */
export const PairTypeId = "~strict-css/Forced/pair";

/** The names `Forced.as` takes: the system colors forced colors set, and `currentColor`. */
export const names: ReadonlyArray<string> = [...forcedSystemColors, "currentColor"];

/**
 * The value forced colors draw a name as, marked so that a branch under forced colors of a key
 * that carries a color takes it: the package writes these alone.
 */
export const drawnAs = (name: Name): Entry => {
  const made = compose("color", [name], { forced: name });

  // SAFETY: Value is opaque, as `Css` makes it of what `compose` makes: no member of its type is
  // read at runtime.
  return made as typeof made & Value<"color", never>;
};

/** The text and the fill of each role, as system colors. */
export const roles: Readonly<
  Record<Role, readonly [ink: ForcedSystemColor, fill: ForcedSystemColor]>
> = {
  canvas: ["CanvasText", "Canvas"],
  link: ["LinkText", "Canvas"],
  button: ["ButtonText", "ButtonFace"],
  field: ["FieldText", "Field"],
  highlight: ["HighlightText", "Highlight"],
  inverse: ["Canvas", "CanvasText"],
  inactive: ["GrayText", "Canvas"],
};

// Whether a value is a pair `pair` made, of a role there is.
const isPair = <A>(given: A): given is A & Pair =>
  Predicate.hasProperty(given, PairTypeId) &&
  Predicate.isString(given[PairTypeId]) &&
  Object.hasOwn(roles, given[PairTypeId]);

/** The role of a pair, or `undefined` for a value that is none. */
export const roleOf = <A>(given: A): Role | undefined =>
  isPair(given) ? given[PairTypeId] : undefined;

/** The color and the side of an edge, or `undefined` for a value that is none. */
export const edgeOf = (
  given: Edge,
): { readonly color: ForcedSystemColor; readonly inside: boolean } | undefined => {
  // A cast may hand any value: the run reads the record again.
  const held: unknown = Predicate.hasProperty(given, "~strict-css/Forced/edge")
    ? given["~strict-css/Forced/edge"]
    : undefined;

  if (
    !Predicate.isObject(held) ||
    !Predicate.hasProperty(held, "color") ||
    !Predicate.isString(held.color) ||
    !names.includes(held.color) ||
    held.color === "currentColor" ||
    !Predicate.hasProperty(held, "inside") ||
    !Predicate.isBoolean(held.inside)
  ) {
    return undefined;
  }

  // SAFETY: `edge` alone makes the record, and its color was held to a system color just above.
  return { color: held.color as ForcedSystemColor, inside: held.inside };
};

/** The outline's fields of an edge at rest under forced colors. */
export const edgeFields = (edge: {
  readonly color: ForcedSystemColor;
  readonly inside: boolean;
}) => ({
  outlineStyle: "solid",
  outlineWidth: "1px",
  outlineOffset: edge.inside ? "-1px" : "0px",
  outlineColor: drawnAs(edge.color),
});
