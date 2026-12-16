// A pseudo-element of a look, as the key names it and as the stylesheet writes it. Most are
// written as the key is. Three kinds are not:
//
// - one the engines read under names of their own (`::slider-thumb` is `::-webkit-slider-thumb`
//   and `::-moz-range-thumb`), which is a rule for each name: `written` in internal/table.ts;
// - one with a name an author gives (`::highlight(hit)`, `::part(label)`), held to a name;
// - one of a view transition (`::view-transition-old(hero)`, `::view-transition-old(*.slow)`),
//   which names a transition or a class `ViewTransition` made, written under the transition's
//   name in the stylesheet: a hash of the author's, or the author's for an exposed one. Its name
//   is held to letters, digits, `-` and `_`, as a cell's: a look's types read a key's
//   pseudo-element up to its first `.`.

import type { Cell } from "./ident.ts";
import type { RuleKind, Tree } from "./value.ts";
import type { Wrong } from "./wrong.ts";

import { InvalidValue } from "./errors.ts";
import { cellOf, escaped } from "./ident.ts";
import { contentId } from "./names.ts";
import { ruleKey } from "./store.ts";
import { familyOf, movedTo, pseudoLetter, pseudoList, pseudoMoved, written } from "./table.ts";
import { Ref } from "./value.ts";

const transitionPart = /^::view-transition-(?:group|group-children|image-pair|old|new)\((.*)\)$/s;

const named = /^::(?:highlight|part)\((.*)\)$/s;

/** The transition a key of a view transition's part names: its kind, and its name. */
const transitionOf = (
  pseudo: string,
): { readonly kind: RuleKind; readonly name: string } | undefined => {
  const name = transitionPart.exec(pseudo)?.[1];

  if (name === undefined) return undefined;

  return name.startsWith("*.")
    ? { kind: "view-transition-class", name: name.slice(2) }
    : { kind: "view-transition", name };
};

// The ids a transition of the name has: a hash of the name, or the name for an exposed one. A
// class is never exposed.
const idsOf = (kind: RuleKind, name: string): ReadonlyArray<string> => {
  const own = escaped(name);

  return kind === "view-transition"
    ? [contentId(JSON.stringify([kind, own])), `=${own}`]
    : [contentId(JSON.stringify([kind, own]))];
};

const refuse = (where: string, pseudo: string, takes: string): never => {
  throw new InvalidValue({ where, value: `the key ${JSON.stringify(pseudo)}`, takes });
};

/**
 * The id of the transition a key of a view transition's part names, among the rules `has`
 * holds, or a refusal: no transition or class of the name was made, or two were.
 */
const madeOf = (
  where: string,
  pseudo: string,
  kind: RuleKind,
  name: string,
  has: (key: string) => boolean,
): string => {
  const made = idsOf(kind, name).filter((id) => has(ruleKey(kind, id)));
  const [id] = made;

  if (id === undefined) {
    return refuse(
      where,
      pseudo,
      kind === "view-transition"
        ? `No view transition is named ${JSON.stringify(name)}: the key is made from the transition, by ViewTransition.pseudoElement.`
        : `No class of view transitions is named ${JSON.stringify(name)}: the key is made from the class, by ViewTransition.pseudoElement.`,
    );
  }

  if (made.length > 1) {
    return refuse(
      where,
      pseudo,
      `ViewTransition.make and ViewTransition.exposed both made a transition named ${JSON.stringify(name)}: give one another name.`,
    );
  }

  return id;
};

/**
 * Whether a key is a pseudo-element a look draws, held to its argument, or a refusal. `has` says
 * whether the realm holds a rule, by `ruleKey`: a view transition's part names one made before.
 */
export const isPseudo = (where: string, pseudo: string, has: (key: string) => boolean): boolean => {
  // `::view-transition-old(*)` has the form of a key, and is every transition at once.
  const moved = Object.hasOwn(pseudoMoved, pseudo) ? movedTo(pseudo) : undefined;

  if (moved !== undefined) {
    return refuse(where, pseudo, `${moved.replace(/^[a-z]/, (letter) => letter.toUpperCase())}.`);
  }

  if (pseudoLetter(pseudo) === undefined) return false;

  const argument = named.exec(pseudo)?.[1];

  if (argument !== undefined) {
    cellOf(`${where}: ${pseudo}`, argument);

    return true;
  }

  const transition = transitionOf(pseudo);

  if (transition !== undefined) {
    cellOf(`${where}: ${pseudo}`, transition.name);
    madeOf(where, pseudo, transition.kind, transition.name, has);
  }

  return true;
};

/**
 * The texts the stylesheet writes a pseudo-element as, one rule each: the engines' own names,
 * or the key with a transition's name in the stylesheet. A key that is none (a tree forged
 * behind a cast) is refused.
 */
export const writtenOf = (pseudo: string, has: (key: string) => boolean): ReadonlyArray<Tree> => {
  if (pseudo === "") return [[]];

  if (pseudoLetter(pseudo) === undefined || !isPseudo("a look", pseudo, has)) {
    return refuse("a look", pseudo, `It is no pseudo-element a look draws: ${pseudoList}.`);
  }

  const engines = written[familyOf(pseudo)];

  if (engines !== undefined) return engines.map((each) => [each]);

  const transition = transitionOf(pseudo);

  if (transition === undefined) return [[pseudo]];

  const id = madeOf("a look", pseudo, transition.kind, transition.name, has);
  const head = pseudo.slice(0, pseudo.indexOf("(") + 1);

  return [
    [
      transition.kind === "view-transition" ? head : `${head}*.`,
      Ref.Rule({ kind: transition.kind, id }),
      ")",
    ],
  ];
};

/**
 * What is wrong with the argument of a key of a look, or `never`: the name of a highlight or of
 * a part, written as `cellOf` reads it, and the name of a transition or of its class, as
 * `identOf` reads it. Which transitions were made is known when the style module runs.
 */
export type PseudoProblem<K> = K extends `::${"highlight" | "part"}(${infer N})`
  ? Cell<N> extends Wrong<infer S>
    ? `"${K}": ${S}`
    : never
  : K extends `::view-transition-${string}(${infer N})`
    ? (N extends `*.${infer C}` ? C : N) extends infer M extends string
      ? Cell<M, "match-element"> extends Wrong<infer S>
        ? `"${K}": ${S}`
        : never
      : never
    : never;
