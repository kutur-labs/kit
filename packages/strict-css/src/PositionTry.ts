/**
 * A fallback of an anchored element's position: `@position-try`.
 *
 * ```ts
 * // popover.css.ts
 * const below = PositionTry.make({
 *   insetBlockStart: Css.anchor("bottom"),
 *   insetBlockEnd: "auto",
 *   marginBlockStart: "4px",
 * })
 *
 * export const popup = Look.make({
 *   position: "absolute",
 *   insetBlockEnd: Css.anchor("top"),
 *   positionTryFallbacks: Css.list("flip-inline", below),
 * })
 * ```
 *
 * A fallback is a value of `positionTryFallbacks`, alone or in `Css.list` with the others in
 * the order a browser tries them. It is named by its content; a build gives it a short name.
 * The stylesheet has its rule where a class reads it.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Value } from "./Css.ts";
import type { GroupName, PropName, Sets } from "./internal/table.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import { block, declarationsOf, named } from "./internal/rule.ts";
import { group } from "./internal/table.ts";

/**
 * A fallback: a value of `positionTryFallbacks`.
 *
 * @since 0.1.0
 * @category models
 */
export type PositionTry = Value<"fallback", never>;

// What a browser reads in the rule: the insets, the margins, the sizes, how the element is
// aligned in its area, and the anchor and the area themselves.
const accepted = [
  ...(["insetBlockStart", "insetBlockEnd", "insetInlineStart", "insetInlineEnd"] as const),
  ...(["marginBlockStart", "marginBlockEnd", "marginInlineStart", "marginInlineEnd"] as const),
  ...(["inlineSize", "blockSize", "minInlineSize", "minBlockSize"] as const),
  ...(["maxInlineSize", "maxBlockSize"] as const),
  ...(["alignSelf", "justifySelf", "positionAnchor", "positionArea"] as const),
] satisfies ReadonlyArray<PropName>;

/**
 * The longhands a fallback sets: the insets, the margins, the sizes, `alignSelf`,
 * `justifySelf`, `positionAnchor` and `positionArea`. A browser reads no other in the rule.
 *
 * @since 0.1.0
 * @category models
 */
export type Accepted = (typeof accepted)[number];

// A key the rule takes: one of the longhands, or a group of them alone.
type Taken<K> = K extends Accepted
  ? true
  : K extends GroupName
    ? [Exclude<Sets<K>, Accepted>] extends [never]
      ? true
      : false
    : false;

const says =
  "A fallback sets the insets, the margins, the sizes, alignSelf, justifySelf, positionAnchor and positionArea: a browser reads no other property in the rule.";

/**
 * A fallback: where the element is placed when it overflows where its look places it.
 *
 * It throws `InvalidValue` for what the types refuse: no property, a property the rule does not
 * take, a value its key does not take, a value by condition.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const F extends Look.Declarations>(
  fields: F &
    Look.CheckedDeclarations<F> & {
      readonly [K in keyof F]: Taken<K> extends true
        ? unknown
        : Wrong<`a fallback of a position does not set "${K & string}": it sets the insets, the margins, the sizes, alignSelf, justifySelf, positionAnchor and positionArea`>;
    },
): PositionTry =>
  named("position-try", "fallback", [
    block(
      "",
      declarationsOf("PositionTry.make", fields, (name) =>
        (group(name)?.longhands ?? [name]).every((member) => accepted.some((own) => own === member))
          ? undefined
          : says,
      ),
    ),
  ]);
