/**
 * A view transition's name, and how its snapshots are drawn: `view-transition-name`, the
 * `::view-transition-*` pseudo-elements of that name, and `@view-transition`.
 *
 * ```ts
 * // card.css.ts
 * const fade = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
 *
 * const hero = ViewTransition.make("hero", {
 *   navigation: "auto",
 *   group: { animationDuration: "300ms" },
 *   old: { animationName: "none" },
 *   new: { animationName: fade, animationDuration: "200ms" },
 * })
 *
 * export const card = Look.make({ viewTransitionName: hero })
 * ```
 *
 * A transition is a value of `viewTransitionName`: the element that sets it is snapshotted
 * under that name, and the parts given here are the rules of its pseudo-elements, which are the
 * document's and no element's. Its name is its author's, as a mark's is, since a page snapshots
 * one element under each name: a second transition of the name with other parts is a `Clash`.
 * The name in the stylesheet is a hash of it, and a build gives a short one. The stylesheet has
 * the transition's rules where a class reads it.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Value } from "./Css.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { shown } from "./internal/errors.ts";
import {
  block,
  declarationsOf,
  named,
  oneOf,
  onlyOptions,
  optionsOf,
  refuse,
} from "./internal/rule.ts";

/**
 * A view transition: a value of `viewTransitionName`.
 *
 * @since 0.1.0
 * @category models
 */
export type ViewTransition = Value<"transition", never>;

const parts = [
  ["group", "group"],
  ["imagePair", "image-pair"],
  ["old", "old"],
  ["new", "new"],
] as const;

/**
 * What a view transition is made of.
 *
 * - `navigation`: `"auto"` where a page whose stylesheet has the transition takes part in a
 *   transition between two documents of one origin. Left out, the name is of transitions a
 *   script starts.
 * - `group`, `imagePair`, `old`, `new`: the properties of `::view-transition-group(name)`,
 *   `::view-transition-image-pair(name)`, `::view-transition-old(name)` and
 *   `::view-transition-new(name)`, as a look names them. Left out, a part is drawn as the
 *   browser draws it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options<
  G extends Look.Declarations = Look.Declarations,
  I extends Look.Declarations = Look.Declarations,
  O extends Look.Declarations = Look.Declarations,
  N extends Look.Declarations = Look.Declarations,
> {
  readonly navigation?: "auto" | undefined;
  readonly group?: (G & Look.CheckedDeclarations<G>) | undefined;
  readonly imagePair?: (I & Look.CheckedDeclarations<I>) | undefined;
  readonly old?: (O & Look.CheckedDeclarations<O>) | undefined;
  readonly new?: (N & Look.CheckedDeclarations<N>) | undefined;
}

/**
 * A view transition. With no option it is a name alone.
 *
 * It throws `InvalidValue` for what the types refuse: an option that is none, a part with no
 * property, a value its key does not take, a value by condition.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <
  const Name extends string,
  const G extends Look.Declarations = {},
  const I extends Look.Declarations = {},
  const O extends Look.Declarations = {},
  const N extends Look.Declarations = {},
>(
  name: Name &
    (string extends Name
      ? Wrong<"a transition's name is written out: this one was widened to string">
      : unknown),
  options: Options<G, I, O, N> = {},
): ViewTransition => {
  const where = "ViewTransition.make";

  if (!Predicate.isString(name) || !/^[A-Za-z][\w-]*$/.test(name)) {
    refuse(
      where,
      shown(name),
      "A transition has a name: letters, digits, - and _, a letter first.",
    );
  }

  const given = optionsOf(where, options);

  onlyOptions(where, given, ["navigation", ...parts.map(([option]) => option)]);

  // Two elements of a page are never snapshotted under one name, so a transition is named by
  // its author as a mark is, and the name is part of what it is: a second transition of the
  // name with other parts is a `Clash`.
  return named("view-transition", "transition", name, [
    ...(given["navigation"] === undefined
      ? []
      : [
          block("", [
            {
              property: "navigation",
              value: [oneOf(`${where}: navigation`, given["navigation"], ["auto"])],
            },
          ]),
        ]),
    ...parts.flatMap(([option, part]) =>
      given[option] === undefined
        ? []
        : [block(part, declarationsOf(`${where}: ${option}`, given[option]))],
    ),
  ]);
};
