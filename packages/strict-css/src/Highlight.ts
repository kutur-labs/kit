/**
 * A custom highlight: ranges of a page a script names, and the look they are drawn with,
 * `::highlight(name)`.
 *
 * ```ts
 * // search.css.ts
 * export const hit = Highlight.make("search-hit")
 *
 * export const page = Look.make({
 *   [Highlight.pseudoElement(hit)]: { backgroundColor: "#fde047", color: "#000000" },
 * })
 *
 * // search.ts, a module of the page: it registers the ranges under the same name.
 * import { hit } from "./search.css.ts"
 *
 * CSS.highlights.set(hit, new Highlight(range))
 * ```
 *
 * A highlight's name is its author's and the page's: the stylesheet writes it as it is given,
 * and a script registers ranges under it with `CSS.highlights`. So a name is letters, digits,
 * `-` and `_`, with no digit first and no keyword of CSS: the text a script passes is the text
 * the stylesheet reads, with nothing escaped. What `make` gives is that text, typed as a name:
 * a compiled style module keeps it, and a module of the page imports it.
 *
 * The look is drawn on an element whose text the ranges are in, or on one around it: the rule is
 * `.class::highlight(name)`, and a highlight's ranges are drawn with the look of the element
 * their text is in. Every engine reads it. It takes the keys a browser draws on a highlight: its
 * colors, the lines of its text and its shadow, as `::selection` does.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Cell } from "./internal/ident.ts";

import { cellOf } from "./internal/ident.ts";

declare const NameTypeId: unique symbol;

/**
 * A highlight's name: the text a script registers ranges under, made by `make`.
 *
 * @since 0.1.0
 * @category models
 */
export type Name<N extends string = string> = N & { readonly [NameTypeId]: "Highlight" };

/**
 * A highlight's name, checked: letters, digits, `-` and `_`, no digit first, and no keyword of
 * CSS. It throws `InvalidValue` for one that is none.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const N extends string>(name: N & Cell<N>): Name<N> =>
  // SAFETY: the name is the text given; `Name` brands it as made here.
  cellOf("Highlight.make", name) as Name<N>;

/**
 * The key of a look that draws the highlight: `::highlight(name)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const pseudoElement = <const N extends string>(name: Name<N>): `::highlight(${N})` =>
  // SAFETY: `name` is `N`, branded; the template of an intersection is not narrowed to `N`'s.
  `::highlight(${cellOf("Highlight.pseudoElement", name)})` as `::highlight(${N})`;
