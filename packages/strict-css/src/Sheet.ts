/**
 * The stylesheet of the looks made so far, where no build wrote one: a server that renders with
 * interpreted modules, a script that writes a static file, a test.
 *
 * ```ts
 * import "./Button.css.ts"
 *
 * const page = `<style>${Sheet.css()}</style>${html}`
 * ```
 *
 * Where a document exists, the same text is kept in one `<style data-strict-css>` as style
 * modules load, so a browser test draws with no plugin.
 *
 * @since 0.1.0
 */

import type { Items, Look } from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { hashed, render } from "./internal/emit.ts";
import { adopt, compiledSheets, store } from "./internal/registry.ts";
import { Ref } from "./internal/value.ts";

// SAFETY: a look is opaque. At runtime it is its tokens, or a hole, or a list of them; anything
// else a cast put there holds no class.
const classesOf = (looks: Items<Look<string, string>>): ReadonlyArray<string> => {
  if (Array.isArray(looks))
    return looks.flatMap((look: Items<Look<string, string>>) => classesOf(look));

  return Predicate.isString(looks) ? looks.split(" ") : [];
};

/**
 * The stylesheet's text. With no argument it has a rule for every look made in this realm, and
 * the tokens, dynamic properties and keyframes they read. Given looks, it has the rules of those
 * looks alone, which is what a test of one component reads. The same looks give the same text in
 * any order.
 *
 * Under the Vite plugin in a dev server or in Vitest, the style modules the plugin compiled add
 * their rules whole: a compiled look is text, and no build names which rule is whose.
 *
 * @since 0.1.0
 */
export const css = (...looks: ReadonlyArray<Items<Look<string, string>>>): string => {
  const all = store();

  // A token made while another store was the realm's, as by a build in this process.
  adopt(all);

  const compiled = [...compiledSheets().values()].join("");

  if (looks.length === 0) return render(all) + compiled;

  const held = new Set(classesOf(looks));

  return (
    render({
      ...all,
      atoms: new Map([...all.atoms.entries()].filter(([className]) => held.has(className))),
    }) + compiled
  );
};

/** A class of the stylesheet, and what it declares. */
export interface Atom {
  readonly className: string;
  /** The property, as CSS spells it. A token's custom property for a class of a theme. */
  readonly property: string;
  /** The pseudo-element it draws, or `""`. */
  readonly pseudo: string;
}

/**
 * The classes of the stylesheet, to say in a test what an element's class sets.
 *
 * @since 0.1.0
 */
export const atoms = (): ReadonlyArray<Atom> =>
  [...store().atoms.values()].map((atom) => ({
    className: atom.className,
    property: atom.property
      .map((piece) => {
        if (Predicate.isString(piece)) return piece;

        return Ref.$is("Var")(piece) ? hashed.variable(piece.id) : "";
      })
      .join(""),
    pseudo: atom.pseudo,
  }));
