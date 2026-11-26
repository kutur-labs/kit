// Readers of the state @effect/ui-kit writes on a part as attributes. A part's `stateOf` is built
// from them, so its `State` holds only what the element's own attributes say.
import type { Attributes } from "./styled.ts";

/** Whether a presence attribute, such as `data-open`, is on the element. */
export const has = (attributes: Attributes, name: string): boolean =>
  attributes[name] !== undefined;

/**
 * Whether an ARIA state, such as `aria-expanded`, is `"true"`. Read a flag from one where another
 * component's part, stacked on the same element, writes the data attribute too: a Tooltip's
 * trigger writes and removes `data-popup-open` on a Dialog's.
 */
export const isTrue = (attributes: Attributes, name: string): boolean =>
  attributes[name] === "true";

/**
 * An enumerated attribute's value, such as `data-orientation`'s. A value outside `values`, or no
 * attribute, reads as the first of them, so list @effect/ui-kit's default first. Type the State
 * field as `(typeof values)[number]`, so it promises no value this cannot return, and name the
 * field under `Values` in the module's `Reads` and `Has`, so `Supported` reports an installed
 * @effect/ui-kit with a value this list lacks.
 */
export const oneOf = <const Values extends readonly [string, ...ReadonlyArray<string>]>(
  attributes: Attributes,
  name: string,
  values: Values,
): Values[number] => values.find((value) => value === attributes[name]) ?? values[0];

/**
 * The value of an enumerated attribute that some states leave out, such as `data-instant`: `null`
 * without the attribute or with a value outside `values`. Type the State field as
 * `(typeof values)[number] | null`, and hold the list against @effect/ui-kit's type as for
 * `oneOf`.
 */
export const oneOfOrNull = <const Values extends ReadonlyArray<string>>(
  attributes: Attributes,
  name: string,
  values: Values,
): Values[number] | null => values.find((value) => value === attributes[name]) ?? null;

/** A numeric attribute's value, such as `data-index`'s; `NaN` without the attribute. */
export const numberOf = (attributes: Attributes, name: string): number =>
  Number(attributes[name] ?? Number.NaN);

/**
 * Where an element is in its open or close transition, as @effect/ui-kit's own `transitionStatus`
 * names it.
 */
export type TransitionStatus = "starting" | "ending" | null;

/** `"starting"` with `data-starting-style`, `"ending"` with `data-ending-style`. */
export const transitionStatusOf = (attributes: Attributes): TransitionStatus => {
  if (has(attributes, "data-starting-style")) return "starting";

  return has(attributes, "data-ending-style") ? "ending" : null;
};
