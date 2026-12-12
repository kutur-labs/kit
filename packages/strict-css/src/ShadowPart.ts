/**
 * A part of a custom element's shadow tree: the element its `part` attribute names, drawn from
 * outside the tree with `::part(name)`.
 *
 * ```ts
 * // picker.css.ts
 * export const label = ShadowPart.make("label")
 *
 * export const picker = Look.make({
 *   display: "block",
 *   [ShadowPart.pseudoElement(label)]: { color: "#0068d6", fontWeight: 600 },
 * })
 *
 * // The custom element writes the name in its shadow tree: <span part="label">…</span>
 * ```
 *
 * The rule is `.class::part(label)`: the look is drawn on the custom element, the host, and the
 * part is drawn with the fields under its key, as an element of its own. A branch under the key
 * reads the host: `[Cond.hover]` is the host hovered. Every engine reads it, and a part takes
 * every key a look sets.
 *
 * A name is its author's and the custom element's: letters, digits, `-` and `_`, with no digit
 * first and no keyword of CSS, written as it is given. What `make` gives is that text, typed as
 * a name, which a compiled style module keeps for the element's module to import.
 *
 * The package writes the document's stylesheet, and the rules of a shadow tree's own stylesheet
 * are not in it: `:host`, `:host()`, `:host-context()`, `::slotted()` and `:has-slotted` match
 * only from inside a shadow tree, so no look writes them.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Cell } from "./internal/ident.ts";

import { cellOf } from "./internal/ident.ts";

declare const NameTypeId: unique symbol;

/**
 * A part's name: the text a custom element writes in a `part` attribute, made by `make`.
 *
 * @since 0.1.0
 * @category models
 */
export type Name<N extends string = string> = N & { readonly [NameTypeId]: "ShadowPart" };

/**
 * A part's name, checked: letters, digits, `-` and `_`, no digit first, and no keyword of CSS.
 * It throws `InvalidValue` for one that is none.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const N extends string>(name: N & Cell<N>): Name<N> =>
  // SAFETY: the name is the text given; `Name` brands it as made here.
  cellOf("ShadowPart.make", name) as Name<N>;

/**
 * The key of a look that draws the part: `::part(name)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const pseudoElement = <const N extends string>(name: Name<N>): `::part(${N})` =>
  // SAFETY: `name` is `N`, branded; the template of an intersection is not narrowed to `N`'s.
  `::part(${cellOf("ShadowPart.pseudoElement", name)})` as `::part(${N})`;
