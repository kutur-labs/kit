// The branches of a property: flattened to one rule each, held to what the types hold them to,
// and put in the order the stylesheet writes them. Nothing here is decided by position: a branch
// that says more comes after one that says less, and two that overlap where neither says more
// are refused.

import * as Predicate from "effect/Predicate";

import { excludes, factsOf, inconsistent, known, literals, says, undecided } from "./cond.ts";
import { Ambiguous, InvalidValue, shown, Unreachable } from "./errors.ts";
import { framesOf, isComposed, kindOf, type Single, type Tree } from "./value.ts";

export { framed, framesOf } from "./value.ts";

/** What is written for a key: a value, or its value by condition, each branch the same again. */
export type Entry = Single | Branched;

/** A value by condition: `rest`, and a branch a condition. */
export interface Branched {
  readonly [branch: string]: Entry;
}

/** One branch of a field: the literals on its way, and its value. */
export interface Branch {
  /** Sorted, so two branches of one condition are one text. */
  readonly lits: ReadonlyArray<string>;
  readonly value: Tree;
}

/** A field as it was read: its branches in the order they are written to the stylesheet. */
export interface Field {
  readonly branches: ReadonlyArray<Branch>;
  /** The facts of a part the field reads. */
  readonly reads: ReadonlyArray<string>;
}

const isLeaf = (written: Entry): written is Single =>
  Predicate.isString(written) ||
  Predicate.isNumber(written) ||
  framesOf(written) !== undefined ||
  // What `Css` and `Token` make holds its text in pieces.
  (Predicate.isObject(written) && Predicate.hasProperty(written, "tree"));

const text = (lits: ReadonlyArray<string>): string =>
  lits.length === 0 ? '"rest"' : JSON.stringify(lits.join("&"));

const same = (a: Tree, b: Tree): boolean => JSON.stringify(a) === JSON.stringify(b);

const both = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean =>
  says(a, b) && says(b, a);

// What is wrong between two branches of one field: nothing where one says more, where they
// never hold at once, where a third branch is exactly both, or where they give one value.
const clash = (all: ReadonlyArray<Branch>, a: Branch, b: Branch): boolean =>
  !says(a.lits, b.lits) &&
  !says(b.lits, a.lits) &&
  !excludes(a.lits, b.lits) &&
  !all.some((third) => both(third.lits, [...a.lits, ...b.lits])) &&
  !same(a.value, b.value);

// A branch after every branch it says more than. Among the rest, by text: the same field gives
// the same rules in the same order, in any key order.
const ordered = (branches: ReadonlyArray<Branch>): ReadonlyArray<Branch> => {
  const left = [...branches].sort((a, b) => (a.lits.join("&") < b.lits.join("&") ? -1 : 1));
  const out: Array<Branch> = [];

  while (left.length > 0) {
    const next = left.findIndex(
      (branch) => !left.some((other) => other !== branch && says(branch.lits, other.lits)),
    );

    out.push(...left.splice(Math.max(next, 0), 1));
  }

  return out;
};

const schemed =
  "A color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone.";

/** A color written as text, or a value of the kind made by a constructor or a token. */
export const isColor = (value: Single): boolean =>
  isComposed(value)
    ? kindOf(value) === "color"
    : Predicate.isString(value) &&
      (value.startsWith("#") || value === "transparent" || value === "currentColor");

/**
 * Whether a value of another kind carries a color, as `Css.TintRead` says: a shadow of a box or of
 * text, a gradient, an image of one color, a filter with a shadow, and a list or a choice of one.
 */
export const isTinted = (value: Single): boolean =>
  isComposed(value) &&
  kindOf(value) !== "color" &&
  (value.tinted === true ||
    kindOf(value) === "shadow" ||
    kindOf(value) === "textShadow" ||
    (value.items ?? []).some((item) => isTinted(item)) ||
    (value.choices ?? []).some((choice) => isTinted(choice)));

const tintedUnderForced =
  'Under forced colors its color ignores the user\'s, or forced colors drop it: write "none" there, or a value with no color.';

// The branch a value stands in, held to what a conjunction and its reader take.
const branchOf = (
  where: string,
  path: ReadonlyArray<string>,
  allows: (lits: ReadonlyArray<string>) => string | undefined,
): ReadonlyArray<string> => {
  const lits = [...path].sort();
  const broken = inconsistent(path);

  // A literal with its negation, two values of one state, a width under a narrower one: no
  // element is ever in the branch, so its rule would be dead text in the stylesheet. A literal
  // named twice holds for elements, and is refused as written wrong.
  if (broken !== undefined && !broken.startsWith("it names")) {
    throw new Unreachable({
      key: where,
      reason: `the branch ${text(path)} holds for no element: ${broken}.`,
    });
  }

  const refused = broken === undefined ? allows(lits) : `This conjunction never holds: ${broken}.`;

  if (refused !== undefined) {
    throw new InvalidValue({ where, value: `the branch ${text(path)}`, takes: refused });
  }

  return lits;
};

// The keys of a value by condition, held to its form: branches, six levels at most, and a
// `rest` that is a value.
const branchesIn = (
  where: string,
  value: Branched,
  depth: number,
): ReadonlyArray<readonly [string, Entry]> => {
  const refuse = (given: string, takes: string): never => {
    throw new InvalidValue({ where, value: given, takes });
  };

  if (!Predicate.isObject(value) || Array.isArray(value)) {
    return refuse(
      shown(value),
      "It takes a value, or its value by condition: { rest, [Cond.hover]: value }.",
    );
  }

  const entries = Object.entries<Entry>(value);

  if (depth === 6) {
    refuse(
      "branches nested seven levels",
      "Branches nest six levels at most: join conditions with Cond.and.",
    );
  }

  if (entries.every(([name]) => name === "rest")) {
    refuse("branches with rest alone", "A field with one value is written without branches.");
  }

  if (entries.some(([name, inside]) => name === "rest" && !isLeaf(inside))) {
    refuse(
      "rest with branches",
      "rest is a value; a branch's own rest is written inside the branch.",
    );
  }

  return entries;
};

// Two branches of one field that are one condition, or that overlap where neither says more.
const held = (where: string, branches: ReadonlyArray<Branch>): void => {
  branches.forEach((a, index) => {
    for (const b of branches.slice(index + 1)) {
      if (both(a.lits, b.lits)) {
        throw new InvalidValue({
          where,
          value: `the branches ${text(a.lits)} and ${text(b.lits)}`,
          takes: "They are one condition: write one branch.",
        });
      }

      if (clash(branches, a, b)) {
        throw new Ambiguous({
          key: where,
          first: text(a.lits),
          second: text(b.lits),
          fix: "Nest one in the other, or make one exclude the other with Cond.not.",
        });
      }
    }
  });
};

// A value held to the branch it stands in: a test of `if()` in it that the branch decides
// already, and a color under the system's color scheme, where `Css.lightDark` is the color by
// scheme and follows `colorScheme` where a region of the page sets it, which `Cond.dark` does not.
const leafHeld = (
  where: string,
  path: ReadonlyArray<string>,
  lits: ReadonlyArray<string>,
  value: Single,
): void => {
  for (const test of isComposed(value) ? (value.tests ?? []) : []) {
    const said = undecided(path, test);

    if (said !== undefined) {
      throw new InvalidValue({
        where,
        value: `Css.when in the branch ${text(path)}`,
        takes: `A test of if() decides something: ${said}.`,
      });
    }
  }

  // A sequence of colors, as `scrollbarColor` takes, is colors by scheme as a color is.
  const colors =
    isColor(value) ||
    (isComposed(value) && kindOf(value) === "seq" && (value.items ?? []).some(isColor));

  if (
    lits.some((literal) => literal === "@dark" || literal === "!@dark") &&
    (colors || isTinted(value))
  ) {
    throw new InvalidValue({
      where,
      value: `${colors ? "a color" : "a value with a color"} in the branch ${text(path)}`,
      takes: colors
        ? schemed
        : "A color by color scheme is Css.lightDark(light, dark) inside it, which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone.",
    });
  }

  if (lits.includes("@forced-colors") && isTinted(value)) {
    throw new InvalidValue({
      where,
      value: `a value with a color in the branch ${text(path)}`,
      takes: tintedUnderForced,
    });
  }
};

/**
 * Reads what is written for a key: a value, or its value by condition. `leaf` reads one value
 * and adds the facts it reads to `reads`.
 */
export const fieldOf = (
  where: string,
  written: Entry,
  leaf: (value: Single, reads: Set<string>) => Tree,
  allows: (lits: ReadonlyArray<string>) => string | undefined = () => undefined,
): Field => {
  const reads = new Set<string>();
  const branches: Array<Branch> = [];

  const walk = (value: Entry, path: ReadonlyArray<string>, depth: number): void => {
    if (isLeaf(value)) {
      const lits = branchOf(where, path, allows);

      leafHeld(where, path, lits, value);

      for (const fact of factsOf(lits)) reads.add(fact);

      branches.push({ lits, value: leaf(value, reads) });

      return;
    }

    for (const [name, inside] of branchesIn(where, value, depth)) {
      const lits = name === "rest" ? [] : literals(name);

      for (const literal of lits) known(literal);

      walk(inside, [...path, ...lits], depth + 1);
    }
  };

  walk(written, [], 0);
  held(where, branches);

  return { branches: ordered(branches), reads: [...reads].sort() };
};
