// What the style modules of a realm have made: atoms, tokens, dynamic properties and keyframes.
// One store per realm under `Symbol.for`, so two copies of the package, or a module loaded
// twice, add to one stylesheet. Making the same content twice is no error; two contents under
// one name are a `Clash`.

import type { Kind } from "../Css.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { render } from "./emit.ts";
import { Clash } from "./errors.ts";
import { noted, withdrawn, type Makers } from "./makers.ts";
import { dynamicName } from "./names.ts";
import { Ref } from "./value.ts";

/** One branch of a field as a rule: where it applies, and the value there. */
export interface Rule {
  readonly at: ReadonlyArray<Tree>;
  readonly own: Tree;
  readonly around: ReadonlyArray<Tree>;
  readonly value: Tree;
}

/** One key with all of its branches under one class. */
export interface Atom {
  readonly className: string;
  /** A recipe's or a look's, or a caller's override: the layer its rules stand in. */
  readonly layer: "sc" | "so";
  /** The property, as CSS spells it: a name, or a token's custom property. */
  readonly property: Tree;
  readonly pseudo: string;
  /** In the order written: a branch that says more after one that says less. */
  readonly rules: ReadonlyArray<Rule>;
  readonly encoding: string;
}

/** A token: a custom property with its default. */
export interface Variable {
  readonly id: string;
  readonly kind: Kind;
  /** The default at rest, then its values under conditions of the page. */
  readonly steps: ReadonlyArray<{ readonly at: ReadonlyArray<string>; readonly value: Tree }>;
  /** Declared once at the root. A default that reads a token is a fallback where it is read. */
  readonly rooted: boolean;
  /**
   * Registered as a property that does not inherit: a theme of it stays on the element it is set
   * on. Its default is a fallback where it is read, since a declaration at the root would stay
   * there too.
   */
  readonly local: boolean;
  /** The default as an author reads it, for the message of two contents under one name. */
  readonly shown?: string | undefined;
  /** Made by `Token.consts`: no theme sets it, so it is what its default says on every element. */
  readonly fixed?: boolean | undefined;
  readonly encoding: string;
}

/** A custom property a view sets inline, registered so a wrong value falls back. */
export interface Dynamic {
  readonly name: string;
  readonly syntax: string;
  readonly initial: string;
  readonly encoding: string;
}

export interface Keyframes {
  readonly id: string;
  readonly stops: ReadonlyArray<{
    readonly stop: string;
    readonly declarations: ReadonlyArray<{ readonly property: string; readonly value: Tree }>;
  }>;
  /** The longhands the frames set: keys of the look that names them. */
  readonly animates: ReadonlyArray<string>;
}

/** A token group as it was made: one name made twice with other tokens is two groups. */
export interface Tokens {
  readonly encoding: string;
  readonly shown: string;
}

export interface Store {
  readonly atoms: Map<string, Atom>;
  readonly variables: Map<string, Variable>;
  /** The letters of each token group in its keys, to the group's name. */
  readonly groups: Map<string, string>;
  /** What each token group is, by name: what made it, and the names of its tokens. */
  readonly tokensOf: Map<string, Tokens>;
  /** Each token's custom property, to the token. */
  readonly customs: Map<string, string>;
  /** By the custom property each is written to. */
  readonly dynamics: Map<string, Dynamic>;
  readonly keyframes: Map<string, Keyframes>;
  /** The dynamic properties a recipe lists, by name: registered whether or not a look reads one. */
  readonly listed: Set<string>;
  /** Each mark made, by name, to where it was made: a second place under one name is a `Clash`. */
  readonly marks: Map<string, string>;
  /** Each key letters of a custom property, to the token it is of. */
  readonly customKeys: Map<string, string>;
  /**
   * The modules that made each entry a second content is refused under, by table and key. A dev
   * server takes an edited module's entries out with `withdraw`.
   */
  readonly makers: Makers;
}

const slot: unique symbol = Symbol.for("@kutur-kit/strict-css/registry/3");

interface Realm {
  [slot]?: Store;
}

// SAFETY: the slot is this package's own, under a name no other code writes: it is empty or
// holds a store that `store` below made.
const realm = globalThis as typeof globalThis & Realm;

/** A store that holds nothing. */
export const empty = (): Store => ({
  atoms: new Map(),
  variables: new Map(),
  groups: new Map(),
  tokensOf: new Map(),
  customs: new Map(),
  dynamics: new Map(),
  keyframes: new Map(),
  listed: new Set(),
  marks: new Map(),
  customKeys: new Map(),
  makers: new Map(),
});

// The tables an entry is refused in under a second content, and so withdrawn from with the
// module that made it. An atom and keyframes are named by their content: a stale one is the
// same one.
const owned = [
  "variables",
  "customs",
  "groups",
  "tokensOf",
  "dynamics",
  "marks",
  "customKeys",
] as const;

const makes = (table: (typeof owned)[number], key: string): void => {
  noted(store().makers, `${table}\0${key}`);
};

/**
 * Takes out of `store` what only `modules` made: the tokens, groups, dynamic properties and
 * marks a module makes again when it runs again, with another content if its file changed.
 */
export const withdraw = (store: Store, modules: ReadonlySet<string>): void => {
  for (const entry of withdrawn(store.makers, modules)) {
    const at = entry.indexOf("\0");
    const table = owned.find((name) => name === entry.slice(0, at));

    if (table !== undefined) store[table].delete(entry.slice(at + 1));
  }
};

// Everything ever made in the realm that a look can read and its own module may not make again:
// a token, a dynamic property, keyframes. A module of a dependency runs once in a process, so a
// later pass, with a store of its own, would read its tokens and find none. `adopt` brings into
// a store what its classes read. The latest content under a name is kept: a pass that makes two
// is refused by its own store.
interface Origin {
  readonly atoms: Map<string, Atom>;
  readonly variables: Map<string, { readonly variable: Variable; readonly custom: string }>;
  readonly dynamics: Map<string, Dynamic>;
  readonly keyframes: Map<string, Keyframes>;
}

const originSlot: unique symbol = Symbol.for("@kutur-kit/strict-css/origin/2");

const compiledSlot: unique symbol = Symbol.for("@kutur-kit/strict-css/compiled/1");

const listedSlot: unique symbol = Symbol.for("@kutur-kit/strict-css/compiled-classes/1");

interface Kept {
  [originSlot]?: Origin;
  [compiledSlot]?: Map<string, string>;
  [listedSlot]?: Map<string, ReadonlyArray<Listed>>;
}

// SAFETY: as `realm` above: the slots are this package's own.
const kept = globalThis as typeof globalThis & Kept;

const origin = (): Origin =>
  (kept[originSlot] ??= {
    atoms: new Map(),
    variables: new Map(),
    dynamics: new Map(),
    keyframes: new Map(),
  });

/**
 * An atom made in the realm before, by its class: one of a module that ran in an earlier pass. A
 * class is a hash of its rules, so it names the same atom in every pass.
 */
export const made = (className: string): Atom | undefined => origin().atoms.get(className);

/**
 * The stylesheets of the style modules a dev server or Vitest compiled, by module: their rules
 * are text the plugin wrote, and no atom of this realm's store.
 */
export const compiledSheets = (): Map<string, string> => (kept[compiledSlot] ??= new Map());

/** A class of a stylesheet, and what it declares: what `Sheet.classes` lists. */
export interface Listed {
  readonly className: string;
  readonly property: string;
  readonly pseudo: string;
  readonly override: boolean;
}

/** The classes of the same modules, by module: their rules are text, which names no property. */
export const compiledClasses = (): Map<string, ReadonlyArray<Listed>> =>
  (kept[listedSlot] ??= new Map());

/**
 * Brings into `store` the tokens, dynamic properties and keyframes its classes read and it lacks,
 * from what was made in the realm before.
 */
export const adopt = (store: Store): void => {
  const from = origin();
  const seen = new Set<string>();

  const noteAll = (tree: Tree): void => {
    for (const piece of tree) if (!Predicate.isString(piece)) note(piece);
  };

  const note: (ref: Ref) => void = Ref.$match({
    Var: ({ id }) => {
      const held = from.variables.get(id);

      if (seen.has(`v:${id}`)) return;

      seen.add(`v:${id}`);

      if (!store.variables.has(id) && held !== undefined) {
        store.variables.set(id, held.variable);
        store.customs.set(held.custom, id);
      }

      for (const step of store.variables.get(id)?.steps ?? []) noteAll(step.value);
    },
    Dynamic: ({ name }) => {
      const custom = dynamicName(name);
      const held = from.dynamics.get(custom);

      if (!store.dynamics.has(custom) && held !== undefined) store.dynamics.set(custom, held);
    },
    Frames: ({ id }) => {
      const held = from.keyframes.get(id);

      if (seen.has(`k:${id}`)) return;

      seen.add(`k:${id}`);

      if (!store.keyframes.has(id) && held !== undefined) store.keyframes.set(id, held);

      for (const stop of store.keyframes.get(id)?.stops ?? []) {
        for (const declaration of stop.declarations) noteAll(declaration.value);
      }
    },
    Fact: () => undefined,
    Mark: () => undefined,
  });

  for (const atom of store.atoms.values()) {
    noteAll(atom.property);

    for (const rule of atom.rules) noteAll(rule.value);
  }
};

/** The realm's store, made when first asked for. */
export const store = (): Store => (realm[slot] ??= empty());

/**
 * Puts a store in the realm's slot and returns the one that was there. A build runs its style
 * modules against a store of its own and puts the earlier one back, so a failed build leaves
 * nothing behind and two builds in one process do not read each other's tokens.
 */
export const swap = (next: Store | undefined): Store | undefined => {
  const held = realm[slot];

  if (next === undefined) delete realm[slot];
  else realm[slot] = next;

  return held;
};

let scheduled = false;

const write = (): void => {
  scheduled = false;

  const found = document.querySelector("style[data-strict-css]");
  const style = found ?? document.head.appendChild(document.createElement("style"));

  style.setAttribute("data-strict-css", "");
  style.textContent = render(store());
};

// Where a document exists, the stylesheet follows the store: once per task, however many atoms
// a module made.
const changed = (): void => {
  if (typeof document === "undefined" || scheduled) return;
  scheduled = true;
  queueMicrotask(write);
};

const put = <K, V extends { readonly encoding: string; readonly shown?: string | undefined }>(
  map: Map<K, V>,
  key: K,
  name: string,
  entry: V,
  hashed = false,
): void => {
  const held = map.get(key);

  if (held === undefined) {
    map.set(key, entry);
    changed();
  } else if (held.encoding !== entry.encoding) {
    throw new Clash({
      named: name,
      first: held.shown ?? held.encoding,
      second: entry.shown ?? entry.encoding,
      hashed,
    });
  }
};

export const putAtom = (atom: Atom): void => {
  // Written once by itself first: an atom whose text no stylesheet can hold, which only a tree
  // forged behind a cast makes, is refused where it is made and never enters the store.
  if (!store().atoms.has(atom.className)) {
    render({ ...empty(), atoms: new Map([[atom.className, atom]]) });
  }

  put(store().atoms, atom.className, `the class ${atom.className}`, atom, true);
  origin().atoms.set(atom.className, atom);
};

export const putVariable = (variable: Variable, custom: string): void => {
  const all = store();
  const holder = all.customs.get(custom);

  // Two tokens whose custom properties hash alike would set each other.
  if (holder !== undefined && holder !== variable.id) {
    throw new Clash({
      named: `the custom property ${custom}`,
      first: `the token ${holder}`,
      second: `the token ${variable.id}`,
      hashed: true,
    });
  }

  put(all.variables, variable.id, `the token ${variable.id}`, variable);
  all.customs.set(custom, variable.id);
  makes("variables", variable.id);
  makes("customs", custom);
  origin().variables.set(variable.id, { variable, custom });
};

/** Holds a token group's letters for the group. Two groups whose letters meet are a `Clash`. */
export const putGroup = (letters: string, name: string): void => {
  const held = store().groups.get(letters);

  makes("groups", letters);

  if (held === undefined) store().groups.set(letters, name);
  else if (held !== name) {
    throw new Clash({
      named: `the key letters ${letters}`,
      first: `the token group ${held}`,
      second: `the token group ${name}`,
      hashed: true,
    });
  }
};

/**
 * Holds what a token group is. One name made twice with other tokens, or by another of
 * `Token.vars`, `Token.local` and `Token.consts`, is a `Clash`: the second group's tokens would
 * be read as the first's.
 */
export const putTokens = (name: string, tokens: Tokens): void => {
  put(store().tokensOf, name, `the token group ${name}`, tokens);
  makes("tokensOf", name);
};

/**
 * Holds the key letters of a token's custom property for the token: what a part allows a theme
 * by, and the leading letters of the class that sets it. Two tokens whose letters meet would be
 * allowed and denied as one, and a theme of one would replace a theme of the other in a merge.
 */
export const putCustomKey = (letters: string, token: string): void => {
  const held = store().customKeys.get(letters);

  makes("customKeys", letters);

  if (held === undefined) store().customKeys.set(letters, token);
  else if (held !== token) {
    throw new Clash({
      named: `the key letters ${letters}`,
      first: `the token ${held}`,
      second: `the token ${token}`,
      hashed: true,
    });
  }
};

/**
 * Holds a mark's name for the place that made it. A second mark of the name, made elsewhere, is
 * a `Clash`: both would be one class, and a look that reads one would read the states of the
 * other's element. The same place again is the same module run again.
 */
export const putMark = (name: string, place: string | undefined): void => {
  const held = store().marks.get(name);

  makes("marks", name);

  if (held === undefined || place === undefined) {
    if (place !== undefined) store().marks.set(name, place);
  } else if (held !== place) {
    throw new Clash({
      named: `the mark ${name}`,
      first: `the one made at ${held}`,
      second: `the one made at ${place}`,
    });
  }
};

export const putDynamic = (dynamic: Dynamic, custom: string): void => {
  put(store().dynamics, custom, `the dynamic property ${custom}`, dynamic);
  makes("dynamics", custom);
  origin().dynamics.set(custom, dynamic);
};

export const putKeyframes = (keyframes: Keyframes): void => {
  origin().keyframes.set(keyframes.id, keyframes);

  if (!store().keyframes.has(keyframes.id)) {
    store().keyframes.set(keyframes.id, keyframes);
    changed();
  }
};

/** Notes a dynamic property a recipe lists. */
export const listDynamic = (name: string): void => {
  if (!store().listed.has(name)) {
    store().listed.add(name);
    changed();
  }
};
