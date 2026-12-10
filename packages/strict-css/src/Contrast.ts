/**
 * What the colors of an element draw, for the build's check of contrast: the `contrast` field
 * of a look. It is a statement, and emits no CSS.
 *
 * The build compares the color of an element (its `color`, or `WebkitTextFillColor` where set)
 * with the fill it is drawn over, in every branch of the page and each scheme the app draws,
 * against WCAG 2.2: 4.5:1 for text, 3:1 for large text and for a mark. Where `color` is set the element draws
 * text, and says nothing; another statement is written:
 *
 * ```ts
 * import * as Contrast from "@kutur-kit/strict-css/Contrast"
 *
 * const box = Look.make({
 *   color: tone.on,
 *   backgroundColor: { rest: color.field, [checked]: tone.base },
 *   contrast: { rest: Contrast.nothing, [checked]: Contrast.mark },
 * })
 * const disabled = Look.make({ opacity: 0.5, contrast: Contrast.inactive })
 * ```
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import { ContrastTypeId, type ContrastName } from "./internal/statement.ts";

/**
 * A statement of what an element's colors draw. `N` is its name.
 *
 * @since 0.1.0
 * @category models
 */
export interface Contrast<out N extends ContrastName = ContrastName> {
  readonly [ContrastTypeId]: N;
}

/**
 * Any statement.
 *
 * @since 0.1.0
 * @category models
 */
export type Any = Contrast;

const made = <const N extends ContrastName>(name: N): Contrast<N> =>
  // SAFETY: a statement is opaque; a look reads its name and its text as a leaf of a field.
  Object.freeze({ [ContrastTypeId]: name, tree: [name] }) as Contrast<N>;

/**
 * Text: 4.5:1 against its fill, 3:1 where its size is at least 24px, or 18.67px at a weight of
 * 700 or more (WCAG 2.2 1.4.3). What an element that sets `color` draws, unless it says other.
 *
 * @since 0.1.0
 * @category statements
 */
export const text: Contrast<"text"> = made("text");

/**
 * A mark that says something, such as a check or a radio's dot: 3:1 against its fill (WCAG 2.2
 * 1.4.11).
 *
 * @since 0.1.0
 * @category statements
 */
export const mark: Contrast<"mark"> = made("mark");

/**
 * Nothing to read: a fill with no text on it, a separator, a track. Its colors are not
 * compared.
 *
 * @since 0.1.0
 * @category statements
 */
export const nothing: Contrast<"nothing"> = made("nothing");

/**
 * A component that takes no input: WCAG 2.2 asks no ratio of it (1.4.3, inactive components).
 * Its colors are not compared.
 *
 * @since 0.1.0
 * @category statements
 */
export const inactive: Contrast<"inactive"> = made("inactive");
