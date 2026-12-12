// What the style modules of a realm have made: atoms, tokens, dynamic properties and keyframes.
// One store per realm under `Symbol.for`, so two copies of the package, or a module loaded
// twice, add to one stylesheet. Making the same content twice is no error; two contents under
// one name are a `Clash`.

import type { Atom, Dynamic, Keyframes, Listed, NamedRule, Store, Variable } from "./store.ts";
import type { RuleKind, Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { render } from "./emit.ts";
import { Clash } from "./errors.ts";
import { shownToken } from "./group-id.ts";
import { noted, withdrawn } from "./makers.ts";
import { dynamicName } from "./names.ts";
import { ruleKey, treesOf } from "./store.ts";
import { Ref } from "./value.ts";

const slot: unique symbol = Symbol.for("@kutur-kit/strict-css/registry/7");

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
  groupDefinitions: new Map(),
  customs: new Map(),
  dynamics: new Map(),
  keyframes: new Map(),
  rules: new Map(),
  ruleNames: new Map(),
  listed: new Set(),
  marks: new Map(),
  customKeys: new Map(),
  surfaces: new Map(),
  definitions: new Map(),
  makers: new Map(),
  overrideKeys: new Map(),
  overrideStatements: new Map(),
  keyDefinitions: new Map(),
});

// The tables an entry is refused in under a second content, and so withdrawn from with the
// module that made it. An atom and keyframes are named by their content: a stale one is the
// same one.
const owned = [
  "variables",
  "customs",
  "groups",
  "dynamics",
  "marks",
  "customKeys",
  "ruleNames",
  "rules",
] as const;

/** Notes the running module as a maker of an entry of a table it is withdrawn from. */
export const makes = (table: (typeof owned)[number], key: string): void => {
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

  // A surface's and a token group's definitions each name the module that made it, kept in the
  // order of their places: the first left is the one held.
  const left = <D extends { readonly module: string | undefined }>(
    map: Map<string, ReadonlyArray<D>>,
    held?: Map<string, D>,
  ): void => {
    for (const [id, definitions] of map) {
      const kept = definitions.filter(
        (made) => made.module === undefined || !modules.has(made.module),
      );

      const [first] = kept;

      if (kept.length === definitions.length) continue;

      if (first === undefined) {
        map.delete(id);
        held?.delete(id);
      } else {
        map.set(id, kept);
        held?.set(id, first);
      }
    }
  };

  left(store.definitions, store.surfaces);
  left(store.groupDefinitions);
  left(store.keyDefinitions);
  left(store.overrideStatements);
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
  readonly rules: Map<string, NamedRule>;
}

const originSlot: unique symbol = Symbol.for("@kutur-kit/strict-css/origin/3");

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
    rules: new Map(),
  });

/**
 * A token by its id: of this pass, or made in the realm before by a module of an earlier one,
 * which runs once in a process.
 */
export const madeVariable = (id: string): Variable | undefined =>
  store().variables.get(id) ?? origin().variables.get(id)?.variable;

/**
 * Keyframes by their id: of this pass, or made in the realm before. A store emptied for a test, or
 * by a pass of a dev server, still reads what keyframes made earlier animate.
 */
export const madeKeyframes = (id: string): Keyframes | undefined =>
  store().keyframes.get(id) ?? origin().keyframes.get(id);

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
    Param: () => undefined,
    Rule: ({ kind, id }) => {
      const key = ruleKey(kind, id);
      const held = from.rules.get(key);

      if (seen.has(`r:${key}`)) return;

      seen.add(`r:${key}`);

      if (!store.rules.has(key) && held !== undefined) store.rules.set(key, held);

      for (const tree of treesOf(store.rules.get(key))) noteAll(tree);
    },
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
  // forged behind a cast makes, is refused where it is made and never enters the store. The
  // rules made so far are beside it: a view transition's part names one.
  if (!store().atoms.has(atom.className)) {
    render({ ...empty(), rules: store().rules, atoms: new Map([[atom.className, atom]]) });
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

  // A token's id holds a hash of its group's definition: two contents under one id hash alike.
  put(all.variables, variable.id, `the token ${variable.id}`, variable, true);
  all.customs.set(custom, variable.id);
  makes("variables", variable.id);
  makes("customs", custom);
  origin().variables.set(variable.id, { variable, custom });
};

/**
 * Holds a token group's letters for the group. Two groups whose letters meet are a `Clash`, which
 * names each by `apart`: its label, and where the two share it, its place.
 */
export const putGroup = (
  letters: string,
  id: string,
  apart: (held: string, id: string) => readonly [string, string] = (a, b) => [a, b],
): void => {
  const held = store().groups.get(letters);

  makes("groups", letters);

  if (held === undefined) store().groups.set(letters, id);
  else if (held !== id) {
    const [first, second] = apart(held, id);

    throw new Clash({
      named: `the key letters ${letters}`,
      first: `the token group ${first}`,
      // A sentence names a group by its label, which two groups may share.
      second: `${shownToken(held) === shownToken(id) ? "another" : "the"} token group ${second}`,
      hashed: true,
    });
  }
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
    const [first, second] = markPlaces(held, place);

    throw new Clash({ named: name, first, second, marks: true });
  }
};

// Two places of marks as a sentence names them: each file from the directory both are in, as the
// sentences of surfaces name theirs. A line is said only of two marks in one file: a frame's line
// under Vite is of the code it ran, which is not the source's.
const markPlaces = (first: string, second: string): readonly [string, string] => {
  const placed = /^(?:file:\/\/)?(.*):(\d+):\d+$/;
  const a = placed.exec(first);
  const b = placed.exec(second);

  if (a === null || b === null) return [`at ${first}`, `at ${second}`];

  const [fileA = "", fileB = ""] = [a[1], b[1]];
  let root = fileA.slice(0, fileA.lastIndexOf("/") + 1);

  while (root !== "" && !fileB.startsWith(root)) {
    root = root.slice(0, root.slice(0, -1).lastIndexOf("/") + 1);
  }

  return fileA === fileB
    ? [`in ${fileA.slice(root.length)} at line ${a[2] ?? ""}`, `at line ${b[2] ?? ""}`]
    : [`in ${fileA.slice(root.length)}`, `in ${fileB.slice(root.length)}`];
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

/**
 * Holds a rule a value names. It is named by its content, so the same rule made twice is one
 * rule, and two contents under one name are two that hash alike: a `Clash`.
 */
export const putRule = (rule: NamedRule): void => {
  const key = ruleKey(rule.kind, rule.id);

  origin().rules.set(key, rule);
  put(store().rules, key, `the ${rule.kind} rule ${rule.id}`, rule, true);
  // A rule its author named has another content when its module is edited: it leaves the store
  // with the module, as a token does.
  makes("rules", key);
};

/**
 * Holds the content of a rule its author named. A second rule of the name with another content
 * is a `Clash`: both would be one name in the stylesheet.
 */
export const putRuleName = (kind: RuleKind, name: string, encoding: string): void => {
  const key = ruleKey(kind, name);

  put(store().ruleNames, key, `the ${kind} ${name}`, { encoding, shown: encoding });
  makes("ruleNames", key);
};

/** Notes a dynamic property a recipe lists. */
export const listDynamic = (name: string): void => {
  if (!store().listed.has(name)) {
    store().listed.add(name);
    changed();
  }
};
