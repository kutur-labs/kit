// Short names: what an app's build calls each class, key and custom property. They are assigned
// over everything the build's compiled modules hold, by how often each is written, so the
// commonest take the fewest bytes. A short name means nothing outside its build; the stylesheet's
// content-hashed file name is what ties the two.
//
// What the runtime and a contract read of a class holds here too: its key is its leading
// letters, its id starts with a digit, and a class of a caller's override has `O` before its
// key.

import type { Naming } from "./emit.ts";
import type { RuleKind, Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { NamesMissing } from "./errors.ts";
import { exposedName, markClass, ruleLead, ruleLetter } from "./names.ts";
import { writtenOf } from "./pseudo.ts";
import { ruleKey, treesOf, type Store } from "./store.ts";
import { Ref } from "./value.ts";

/** The names of one build, each from its hashed name. Plain data: it is the names file. */
export interface Names {
  /** A key's letters. */
  readonly keys: Readonly<Record<string, string>>;
  /** A class: an atom's, or a mark's. */
  readonly classes: Readonly<Record<string, string>>;
  /** A token's custom property, by `group.name`. */
  readonly variables: Readonly<Record<string, string>>;
  /** A dynamic property's custom property, by the property's name. */
  readonly dynamics: Readonly<Record<string, string>>;
  readonly keyframes: Readonly<Record<string, string>>;
  /** A rule a value names, by its kind and its content's id: `font-face:1x2y3z`. */
  readonly rules: Readonly<Record<string, string>>;
}

export interface Options {
  /** A lowercase string before every short key and custom property. */
  readonly prefix: string;
  /** Classes the build may not use: those of another stylesheet on the page. */
  readonly avoid: ReadonlyArray<string>;
}

const ruleKinds: ReadonlyArray<RuleKind> = [
  "font-face",
  "counter-style",
  "font-palette-values",
  "position-try",
  "page",
  "view-transition",
  "view-transition-class",
  "font-feature-values",
  "function",
];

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

/** Whether a class is of a caller's override: no key starts with `O`. */
export const isOverride = (className: string): boolean => className.startsWith("O");

/** A class's key: its leading letters, without an override's `O`. */
export const keyOf = (className: string): string =>
  className.replace(/^O/, "").replace(/\d.*$/, "");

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
  readonly variables: Map<string, number>;
  readonly dynamics: Map<string, number>;
  readonly frames: Map<string, number>;
  readonly rules: Map<string, number>;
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
    Rule: ({ kind, id }) => {
      const key = ruleKey(kind, id);

      once(uses.rules, key, treesOf(store.rules.get(key)));
    },
    Param: () => undefined,
  });

  for (const atom of store.atoms.values()) {
    count(uses.keys, keyOf(atom.className));
    count(uses.classes, atom.className);

    noteAll([
      atom.property,
      // A view transition's part names the transition.
      ...writtenOf(atom.pseudo, (key) => store.rules.has(key)),
      ...atom.rules.flatMap((rule) => [...rule.at, rule.own, ...rule.around, rule.value]),
    ]);
  }

  // A dynamic property a recipe lists is registered, and written by a view, whether or not a
  // look reads it.
  for (const name of store.listed) count(uses.dynamics, name);

  // A mark a condition reads and no exported look holds still has a class in a selector.
  for (const name of marks) {
    const className = markClass(name);

    count(uses.classes, className, 0);
    count(uses.keys, keyOf(className), 0);
  }
};

// A short name for each of some names, the commonest first, skipping the names taken.
const named = (
  counts: ReadonlyMap<string, number>,
  name: (index: number) => string,
  taken: (short: string) => boolean = () => false,
): ReadonlyArray<readonly [string, string]> => {
  let index = 0;

  return byUse(counts).map((each) => {
    let short = name(index++);

    while (taken(short)) short = name(index++);

    return [each, short] as const;
  });
};

/**
 * Names everything of a store. `held` are the class lists the compiled modules hold, each as often
 * as it is written: a class written in ten rows is worth a shorter name than one written once.
 */
export const assign = (store: Store, held: ReadonlyArray<string>, options: Options): Names => {
  const uses: Uses = {
    keys: new Map(),
    classes: new Map(),
    variables: new Map(),
    dynamics: new Map(),
    frames: new Map(),
    rules: new Map(),
    kept: new Set(),
  };

  read(store, uses);

  // A mark can be referenced by a selector and an override can be composed by
  // the caller. Only ordinary atoms can share the class of another property.
  const occurrences = new Map<string, Array<number>>();

  held.forEach((list, index) => {
    for (const name of list.split(" ")) {
      if (name === "") continue;
      count(uses.keys, keyOf(name));
      count(uses.classes, name);

      if (store.atoms.get(name)?.layer !== "sc") continue;
      const at = occurrences.get(name) ?? [];
      at.push(index);
      occurrences.set(name, at);
    }
  });

  // A key of a custom property or of a mark starts with an uppercase letter, as its hashed key
  // does, and never with the `O` of an override.
  const lowerKeys = [...uses.keys.entries()].filter(([key]) => !isUpper(key));
  const upperKeys = [...uses.keys.entries()].filter(([key]) => isUpper(key));

  const keys = new Map([
    ...named(new Map(lowerKeys), (index) => `${options.prefix}${nth(index, lower, lower)}`),
    ...named(
      new Map(upperKeys),
      (index) => nth(index, upper, lower),
      (short) => short.startsWith("O"),
    ).map(([key, short]) => [key, `${short}${options.prefix}`] as const),
  ]);

  const avoided = new Set(options.avoid);

  const byKey = new Map<string, Map<string, number>>();

  for (const [name, times] of uses.classes) {
    const key = keyOf(name);
    const group = byKey.get(key) ?? new Map<string, number>();

    group.set(name, times);
    byKey.set(key, group);
  }

  const classes = [...keys.entries()].flatMap(([key, short]) =>
    named(
      byKey.get(key) ?? new Map(),
      (index) => nth(index, digits, digits + lower),
      (id) => avoided.has(`${short}${id}`) || avoided.has(`O${short}${id}`),
    ).map(
      ([className, id]) => [className, `${isOverride(className) ? "O" : ""}${short}${id}`] as const,
    ),
  );

  // Give repeated sets of declarations their shortest available class. Each
  // base and each row is a separate occurrence, even within the same recipe.
  const shared = new Map<string, string>();

  const combined = [...classes]
    .sort(([, a], [, b]) => a.length - b.length)
    .map(([name, value]) => {
      const at = occurrences.get(name);

      if (at === undefined || at.length < 2) return [name, value] as const;
      const key = (isUpper(name) ? "U" : "L") + at.join(",");
      const first = shared.get(key) ?? value;
      shared.set(key, first);

      return [name, first] as const;
    });

  // Tokens and dynamic properties are custom properties alike, so they share one sequence, and
  // none takes the name of a variable effect/ui/kit writes.
  const customs = named(
    new Map([
      ...[...uses.variables.entries()].map(([id, times]) => [`v:${id}`, times] as const),
      ...[...uses.dynamics.entries()].map(([name, times]) => [`d:${name}`, times] as const),
    ]),
    (index) => `--${options.prefix}${nth(index, lower, lower)}`,
    (short) => uses.kept.has(short),
  );

  const pick = (kind: string) =>
    Object.fromEntries(
      customs.flatMap(([name, short]) =>
        name.startsWith(kind) ? [[name.slice(kind.length), short]] : [],
      ),
    );

  // The names rules are given in the stylesheet by their authors.
  const exposed = new Set(
    [...uses.rules.keys()].flatMap((key) => {
      const name = exposedName(key.slice(key.indexOf(":") + 1));

      return name === undefined ? [] : [name];
    }),
  );

  return {
    keys: Object.fromEntries(keys),
    classes: Object.fromEntries(combined),
    variables: pick("v:"),
    dynamics: pick("d:"),
    keyframes: Object.fromEntries(
      named(
        uses.frames,
        (index) => `${options.prefix}k${nth(index, digits + lower, digits + lower)}`,
      ),
    ),
    // Each kind has a sequence of its own, under its letter: a family, a counter style and a
    // page are names of different things, and a fallback of a position is a dashed name.
    // A rule named in the stylesheet by its author keeps that name, and no short name is one.
    rules: Object.fromEntries(
      ruleKinds.flatMap((kind) =>
        named(
          new Map(
            [...uses.rules].filter(
              ([key]) =>
                key.startsWith(`${kind}:`) && exposedName(key.slice(kind.length + 1)) === undefined,
            ),
          ),
          (index) =>
            `${ruleLead(kind)}${options.prefix}${ruleLetter(kind)}${nth(index, digits + lower, digits + lower)}`,
          // A custom property of the build and a dashed name of it are one kind of name.
          (short) => customs.some(([, taken]) => taken === short) || exposed.has(short),
        ),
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
  rule: (kind, id) => exposedName(id) ?? lookup(names.rules, ruleKey(kind, id), `The ${kind} rule`),
});

/** Classes under short names: a look's, an override's, or a recipe's row with its space. */
export const classes = (names: Names) => {
  const counts = new Map<string, number>();

  for (const name of Object.values(names.classes)) count(counts, name);

  return (text: string): string => {
    // Drawing.make must still see duplicate keys in a composed override.
    if (isOverride(text))
      return text
        .split(" ")
        .map((name) => lookup(names.classes, name, "The class"))
        .join(" ");

    const written = new Set<string>();
    let expected = 0;
    const originals = new Set(text.split(" "));

    for (const original of originals) {
      const name = original === "" ? "" : lookup(names.classes, original, "The class");

      if (written.has(name)) continue;
      written.add(name);
      expected += counts.get(name) ?? 1;
    }

    // A server using the client's names file must still draw the whole group.
    // A partial group would silently apply declarations the server removed.
    if (expected !== originals.size) {
      throw new NamesMissing({ missing: `The partial class group in "${text}"` });
    }

    return [...written].join(" ");
  };
};

const oneOf = (members: ReadonlyArray<string>): string =>
  members.length === 1 ? (members[0] ?? "") : `(?:${[...members].sort().join("|")})`;

/**
 * A contract's expression, written again for the build's names. Every override of an app is made
 * by its build, so the hashed expression is asked, of each key an override of the build sets,
 * whether it takes a class of that key. What it takes is written as a list, or as every key but
 * those it refuses, whichever is shorter. No table of the contract is kept.
 */
export const contracts = (names: Names) => {
  const keys = [
    ...new Set(
      Object.keys(names.classes)
        .filter((className) => isOverride(className))
        .map((className) => keyOf(className)),
    ),
  ];

  const cache = new Map<string, string>();

  return (allowed: RegExp): string => {
    const id = String(allowed);
    const known = cache.get(id);

    if (known !== undefined) return known;

    const value = String(contract(names, keys, allowed));

    cache.set(id, value);

    return value;
  };
};

const contract = (names: Names, keys: ReadonlyArray<string>, allowed: RegExp): RegExp => {
  const taken: Array<string> = [];
  const refused: Array<string> = [];

  for (const key of keys) {
    const list = allowed.test(`O${key}0`) ? taken : refused;

    list.push(names.keys[key] ?? "");
  }

  // No override of the build is this contract's: no text passes, and an override is never "".
  if (taken.length === 0) return /^$/;

  const listed = oneOf(taken);

  const others = refused.length === 0 ? "[a-zA-Z]+" : String.raw`(?!${oneOf(refused)}\d)[a-zA-Z]+`;

  const key = listed.length <= others.length ? listed : others;

  return new RegExp(String.raw`^(?:O${key}\d[\da-z]*(?: (?!$)|$))+$`, allowed.flags);
};

/** The custom property a dynamic prop is written to, under short names. */
export const custom = (names: Names, store: Store, property: string): string => {
  const held = store.dynamics.get(property);

  return held === undefined ? property : lookup(names.dynamics, held.name, "The dynamic property");
};
