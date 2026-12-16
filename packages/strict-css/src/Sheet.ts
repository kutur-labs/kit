/**
 * The stylesheet of the looks and recipes made so far, where no build wrote one: a server that
 * renders with its style modules run as they are, a script that writes a static file, a test.
 *
 * ```ts
 * import "./button.css.ts"
 *
 * const page = `<style>${Sheet.css()}</style>${html}`
 * ```
 *
 * Where a document exists, the same text is kept in one `<style data-strict-css>` as style
 * modules load, so a browser test draws with no plugin.
 *
 * @since 0.1.0
 */

import type * as Look from "./Look.ts";
import type * as Part from "./Part.ts";
import type * as Recipe from "./Recipe.ts";

import * as Predicate from "effect/Predicate";

import { listed, render } from "./internal/emit.ts";
import { markNames } from "./internal/mark.ts";
import { adopt, compiledClasses, compiledSheets, store } from "./internal/registry.ts";

/**
 * What a style module makes that a stylesheet has rules for: a look, a recipe, an override.
 *
 * @since 0.1.0
 * @category models
 */
export type Made = Look.Any | Recipe.Any | Part.Override<string, string, string>;

// What a recipe holds besides its classes: its tables, their rows, and two expressions.
type Held =
  | string
  | RegExp
  | boolean
  | undefined
  | ReadonlyArray<Held>
  | { readonly [name: string]: Held };

// The classes in what a style module makes: a look is `[classes]`, a recipe holds its base and
// its rows, an override is its classes.
const classesIn = (made: Held): ReadonlyArray<string> => {
  if (Predicate.isString(made)) return made.split(" ");

  if (made instanceof RegExp || !Predicate.isObjectOrArray(made)) return [];

  return Object.values<Held>(made).flatMap(classesIn);
};

/**
 * The stylesheet's text. With no argument it has a rule for every look, recipe and override
 * made in this realm, and the tokens, dynamic properties and keyframes they read. Given some of
 * them, it has their rules alone, which is what a test of one component reads. The same
 * arguments give the same text in any order.
 *
 * Where the plugin compiled the style modules (`vite dev`, Vitest with the plugin), a module's
 * rules are text: all of them are in the stylesheet, and a value given is answered with the
 * rules of the whole module that made it.
 *
 * @since 0.1.0
 * @category stylesheet
 */
export const css = (...made: ReadonlyArray<Made>): string => {
  const all = store();

  // A token made while another store was the realm's.
  adopt(all);

  // The stylesheets of the style modules a dev server or Vitest compiled, where the plugin runs.
  const compiled = [...compiledSheets().values()];

  if (made.length === 0) return [render(all), ...compiled].join("");

  // SAFETY: a look, a recipe and an override are opaque. Each is the strings a view reads.
  const held = new Set(classesIn(made as never));

  const own = render({
    ...all,
    atoms: new Map([...all.atoms.entries()].filter(([className]) => held.has(className))),
    listed: new Set(),
  });

  // A compiled module holds its rules as text: the text of each module that made one of the
  // values is given whole.
  const others = [...held].filter((className) => className !== "" && !all.atoms.has(className));

  return [
    own,
    ...compiled.filter((css) => others.some((className) => css.includes(`.${className}`))),
  ].join("");
};

/**
 * A class of the stylesheet, and what it declares.
 *
 * @since 0.1.0
 * @category models
 */
export interface Class {
  readonly className: string;
  /**
   * The property, as CSS spells it. A token's custom property for a class of a theme, and `""`
   * for the class of a mark, which names its element and declares nothing.
   */
  readonly property: string;
  /** The pseudo-element it draws, or `""`. */
  readonly pseudo: string;
  /** Whether it is of a caller's override: its rules are in the layer above the others. */
  readonly override: boolean;
}

/**
 * The classes of the stylesheet, to say in a test what an element's class sets: every class a
 * look, a recipe or an override of this realm has, and the class of every mark. Where the
 * plugin compiled the style modules (Vitest with the plugin, a server in `vite dev`), the
 * classes of the modules loaded so far.
 *
 * @since 0.1.0
 * @category stylesheet
 */
export const classes = (): ReadonlyArray<Class> => [
  ...listed(store().atoms.values(), markNames()),
  ...[...compiledClasses().values()].flat(),
];
