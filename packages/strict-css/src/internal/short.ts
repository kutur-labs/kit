// Short names: what an app's build calls each class, key, fact and custom property. They are
// assigned over everything the build's style modules made, by how often each is written, so the
// commonest take the fewest bytes. A short name means nothing outside its build; the stylesheet's
// content-hashed file name is what ties the two.
//
// The one fact `Style` knows holds here too: a token's key is its leading letters and its value
// id starts with a digit.

import type { Naming } from "./emit.ts";
import type { Store } from "./registry.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { NamesMissing } from "./errors.ts";
import { markClass } from "./names.ts";
import { Ref } from "./value.ts";

/** The names of one build, each from its hashed name. Plain data: it is the names file. */
export interface Names {
  /** A key's letters. */
  readonly keys: Readonly<Record<string, string>>;
  /** A class: an atom's, or a mark's. */
  readonly classes: Readonly<Record<string, string>>;
  /** A fact's marker, without its `?`. */
  readonly facts: Readonly<Record<string, string>>;
  /** A token's custom property, by `group.name`. */
  readonly variables: Readonly<Record<string, string>>;
  /** A dynamic property's custom property, by its hashed one. */
  readonly dynamics: Readonly<Record<string, string>>;
  readonly keyframes: Readonly<Record<string, string>>;
}

export interface Options {
  /** A lowercase string before every short key and custom property. */
  readonly prefix: string;
  /** Classes the build may not use: those of another stylesheet on the page. */
  readonly avoid: ReadonlyArray<string>;
}

const lower = "abcdefghijklmnopqrstuvwxyz";

const upper = lower.toUpperCase();

const digits = "0123456789";

// The nth text of a sequence: every one-character text, then every two-character one. The first
// character is of `first`, the others of `rest`.
const nth = (index: number, first: string, rest: string): string => {
  let left = index;
  let count = first.length;
  let length = 1;

  while (left >= count) {
    left -= count;
    count *= rest.length;
    length++;
  }

  let out = "";

  for (let place = 1; place < length; place++) {
    out = (rest[left % rest.length] ?? "") + out;
    left = Math.floor(left / rest.length);
  }

  return (first[left] ?? "") + out;
};

/** A token's key: its leading letters. */
export const keyOf = (token: string): string => token.replace(/[\d!].*$/, "");

const isUpper = (key: string): boolean => /^[A-Z]/.test(key);

// The commonest first; among equals, by hashed name, so one input gives one output.
const byUse = (counts: ReadonlyMap<string, number>): ReadonlyArray<string> =>
  [...counts.entries()]
    .sort(([a, uses], [b, others]) => others - uses || (a < b ? -1 : 1))
    .map(([name]) => name);

const count = (counts: Map<string, number>, name: string, by = 1): void => {
  counts.set(name, (counts.get(name) ?? 0) + by);
};

// The names of a tree's references, in the order they stand.
const refsOf = (tree: Tree): ReadonlyArray<Ref> =>
  tree.flatMap((piece) => (Predicate.isString(piece) ? [] : [piece]));

// How often each name is written, in the stylesheet and in the compiled modules.
interface Uses {
  readonly keys: Map<string, number>;
  readonly classes: Map<string, number>;
  readonly facts: Map<string, number>;
  readonly variables: Map<string, number>;
  readonly dynamics: Map<string, number>;
  readonly frames: Map<string, number>;
  /** The variables effect/ui/kit writes: names no token may take. */
  readonly kept: Set<string>;
}

// What the classes of a store read: tokens, through their defaults too, and the rest.
const read = (store: Store, uses: Uses): void => {
  const marks = new Set<string>();

  const noteAll = (trees: ReadonlyArray<Tree>): void => {
    for (const ref of trees.flatMap((tree) => refsOf(tree))) note(ref);
  };

  const once = (counts: Map<string, number>, name: string, trees: ReadonlyArray<Tree>): void => {
    const first = !counts.has(name);

    count(counts, name);

    if (first) noteAll(trees);
  };

  const note: (ref: Ref) => void = Ref.$match({
    Var: ({ id }) => {
      once(
        uses.variables,
        id,
        (store.variables.get(id)?.steps ?? []).map((step) => step.value),
      );
    },
    Fact: ({ name }) => {
      uses.kept.add(name);
    },
    Dynamic: ({ name }) => {
      count(uses.dynamics, name);
    },
    Frames: ({ id }) => {
      once(
        uses.frames,
        id,
        (store.keyframes.get(id)?.stops ?? []).flatMap((stop) =>
          stop.declarations.map((declaration) => declaration.value),
        ),
      );
    },
    Mark: ({ name }) => {
      marks.add(name);
    },
  });

  for (const atom of store.atoms.values()) {
    count(uses.keys, keyOf(atom.className));
    count(uses.classes, atom.className);

    noteAll([
      atom.property,
      ...atom.steps.flatMap((step) => [step.own, ...step.around, step.value]),
    ]);
  }

  // A mark a condition reads and no exported look holds still has a class in a selector.
  for (const name of marks) {
    const className = markClass(name);

    count(uses.classes, className, 0);
    count(uses.keys, keyOf(className), 0);
  }
};

// What the compiled modules hold: a class or a marker, once for each time it is written.
const held = (looks: ReadonlyArray<string>, uses: Uses): void => {
  for (const token of looks.flatMap((look) => look.split(" "))) {
    if (token.startsWith("?")) count(uses.facts, token.slice(1));

    // A mark is a class with no atom: it is named here, where a look holds it.
    if (/^[A-Za-z]+\d/.test(token)) {
      count(uses.keys, keyOf(token));
      count(uses.classes, token);
    }
  }
};

// A short name for each of some names, the commonest first, skipping the names taken.
const named = (
  counts: ReadonlyMap<string, number>,
  name: (index: number) => string,
  taken: ReadonlySet<string> = new Set(),
): ReadonlyArray<readonly [string, string]> => {
  let index = 0;

  return byUse(counts).map((each) => {
    let short = name(index++);

    while (taken.has(short)) short = name(index++);

    return [each, short] as const;
  });
};

/**
 * Names everything of a store. `looks` are the look strings the compiled modules hold, each as
 * often as it is held: a class written in ten modules is worth a shorter name than one written
 * once.
 */
export const assign = (store: Store, looks: ReadonlyArray<string>, options: Options): Names => {
  const uses: Uses = {
    keys: new Map(),
    classes: new Map(),
    facts: new Map(),
    variables: new Map(),
    dynamics: new Map(),
    frames: new Map(),
    kept: new Set(),
  };

  read(store, uses);
  held(looks, uses);

  const sequence = { lower: 0, upper: 0 };

  // A key of a custom property or of a mark starts with an uppercase letter, as its hashed
  // key does.
  const keys = new Map(
    byUse(uses.keys).map((key) => [
      key,
      `${options.prefix}${
        isUpper(key) ? nth(sequence.upper++, upper, lower) : nth(sequence.lower++, lower, lower)
      }`,
    ]),
  );

  const avoided = new Set(options.avoid);

  const classes = [...keys.entries()].flatMap(([key, short]) =>
    named(
      new Map([...uses.classes.entries()].filter(([className]) => keyOf(className) === key)),
      (index) => `${short}${nth(index, digits, digits + lower)}`,
      avoided,
    ),
  );

  // Tokens and dynamic properties are custom properties alike, so they share one sequence, and
  // none takes the name of a variable effect/ui/kit writes.
  const customs = named(
    new Map([
      ...[...uses.variables.entries()].map(([id, times]) => [`v:${id}`, times] as const),
      ...[...uses.dynamics.entries()].map(([name, times]) => [`d:${name}`, times] as const),
    ]),
    (index) => `--${options.prefix}${nth(index, lower, lower)}`,
    uses.kept,
  );

  const pick = (kind: string) =>
    Object.fromEntries(
      customs.flatMap(([name, short]) =>
        name.startsWith(kind) ? [[name.slice(kind.length), short]] : [],
      ),
    );

  return {
    keys: Object.fromEntries(keys),
    classes: Object.fromEntries(classes),
    facts: Object.fromEntries(named(uses.facts, (index) => nth(index, lower, lower))),
    variables: pick("v:"),
    dynamics: pick("d:"),
    keyframes: Object.fromEntries(
      named(
        uses.frames,
        (index) => `${options.prefix}k${nth(index, digits + lower, digits + lower)}`,
      ),
    ),
  };
};

const lookup = (table: Readonly<Record<string, string>>, name: string, what: string): string => {
  const short = Object.hasOwn(table, name) ? table[name] : undefined;

  if (short === undefined) throw new NamesMissing({ missing: `${what} ${name}` });

  return short;
};

/** What a stylesheet's writer calls each name under `names`. */
export const naming = (names: Names, hashed: Naming): Naming => ({
  atom: (className) => lookup(names.classes, className, "The class"),
  variable: (id) => lookup(names.variables, id, "The token"),
  dynamic: (name) => lookup(names.dynamics, name, "The dynamic property"),
  keyframes: (id) => lookup(names.keyframes, id, "The keyframes"),
  mark: (name) => lookup(names.classes, hashed.mark(name), "The mark"),
});

/** A look's tokens under short names. A tombstone of a key no class of the build has is dropped. */
export const look = (names: Names, text: string): string =>
  text
    .split(" ")
    .flatMap((token) => {
      if (token === "") return [];

      if (token.startsWith("?")) return [`?${lookup(names.facts, token.slice(1), "The fact")}`];

      if (token.endsWith("!")) {
        const key = keyOf(token);

        return Object.hasOwn(names.keys, key) ? [`${names.keys[key] ?? ""}!`] : [];
      }

      return [lookup(names.classes, token, "The class")];
    })
    .join(" ");

const oneOf = (members: ReadonlyArray<string>): string =>
  members.length === 1 ? (members[0] ?? "") : `(?:${members.join("|")})`;

// One expression of a part, written again for the build's names. The hashed expression is asked
// what it refuses, of every key and fact the build has: no table of the part's facts is kept.
const refusing = (names: Names, source: string, facts: boolean): string => {
  const hashed = new RegExp(source);
  const all = Object.entries(names.keys);
  const refused = all.flatMap(([key, short]) => (hashed.test(`${key}0`) ? [short] : []));
  const allowed = all.flatMap(([key, short]) => (hashed.test(`${key}0`) ? [] : [short]));

  const known = Object.entries(names.facts).flatMap(([fact, short]) =>
    hashed.test(`?${fact}`) ? [] : [short],
  );

  const marker = known.length === 0 ? String.raw`\?` : String.raw`\?(?!${oneOf(known)}$)`;

  // Whichever list is shorter: the keys refused, or every key but those allowed.
  const listed = String.raw`${oneOf(refused)}[\d!]`;

  const others =
    allowed.length === 0
      ? String.raw`[a-zA-Z]+[\d!]`
      : String.raw`(?!${oneOf(allowed)}[\d!])[a-zA-Z]+[\d!]`;

  const keys = listed.length <= others.length ? listed : others;

  // The second expression reads no fact: the first refuses a marker for both. With no key of
  // the build to refuse it matches nothing, as a token is never empty.
  if (!facts) return refused.length === 0 ? "^$" : `^${keys}`;

  return refused.length === 0 ? `^${marker}` : `^(?:${keys}|${marker})`;
};

/** A part's two expressions under short names. */
export const part = (names: Names, text: string): string =>
  text
    .split(" ")
    .map((source, index) => refusing(names, source, index === 0))
    .join(" ");

/** A dynamic property as a compiled module holds it, `--name|unit`, under short names. */
export const dynamic = (names: Names, store: Store, text: string): string => {
  const [custom = "", unit = ""] = text.split("|");
  const held = store.dynamics.get(custom);

  return held === undefined
    ? text
    : `${lookup(names.dynamics, held.name, "The dynamic property")}|${unit}`;
};
