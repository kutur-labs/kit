// From what a style module exports to the module a bundle holds: the exports as literals and
// nothing else. A look that reads no fact is its classes in a list of one, a recipe its tables,
// an override its classes, a condition its text. A look that reads a fact of a part, a contract,
// a token, a value, keyframes, facts, a variant and a function exist while styles are built and
// are left out.

import type { Compiled, Rows } from "./recipe.ts";
import type { Store } from "./store.ts";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { LookAsText, MixedExport, NotKept } from "./errors.ts";
import { isOverride, lookIn } from "./look.ts";
import { isContract } from "./part.ts";
import { recipeIn } from "./recipe.ts";

/** A compiled export, as data. */
export type Node = Data.TaggedEnum<{
  /** A look that reads no fact: its classes. */
  Look: { readonly classes: string };
  Recipe: { readonly compiled: Compiled };
  /** A caller's override: its classes, in the layer above every recipe's. */
  Override: { readonly text: string };
  /** Data, as it is. `undefined` is a member an object or a list holds as `undefined`. */
  Plain: { readonly value: string | number | boolean | null | undefined };
  /** A look that reads a fact beside looks that read none: `undefined` in a compiled module. */
  Undefined: {};
  /** A hole in a list: no member, where `undefined` would be one. */
  Hole: {};
  /** The object an earlier export of the module is: one object under two names stays one. */
  Same: { readonly as: string };
  /** `frozen`: the style module froze it, and the compiled one does. */
  List: { readonly items: ReadonlyArray<Node>; readonly frozen?: boolean | undefined };
  /** `bare`: it has no prototype. */
  Members: {
    readonly entries: ReadonlyArray<readonly [string, Node]>;
    readonly frozen?: boolean | undefined;
    readonly bare?: boolean | undefined;
  };
}>;

export const Node = Data.taggedEnum<Node>();

/** The compiled exports of a module, by name, in the order the module exports them. */
export type Exports = ReadonlyArray<readonly [string, Node]>;

/** What a module may export: anything JavaScript holds. */
export type Exported =
  | string
  | number
  | boolean
  | bigint
  | symbol
  | null
  | undefined
  | Holder
  | ReadonlyArray<Exported>
  | ((...given: ReadonlyArray<never>) => Exported);

/** An object a module exports, or the module's exports themselves. */
export interface Holder {
  readonly [name: string]: Exported;
}

/** Whether a module's namespace, as `import()` gives it, is one. Every object is. */
export const isHolder = (value: unknown): value is Holder => Predicate.isObject(value);

/**
 * A module that reads another module's namespace and holds it in a list. `import()` gives a
 * promise, and a promise resolved with a module that exports `then` calls that export: the
 * build would take what the function gave for the module's exports, or wait for it for ever. A
 * list is no thenable.
 */
export const reader = (specifier: string): string =>
  `import * as read from ${JSON.stringify(specifier)};\nexport const held = [read];\n`;

/** A module's namespace as an object of its own. One that exports `then` is refused. */
export const exportsOf = (module: string, exported: Holder): Holder => {
  // A view that took the compiled module with `import()` would be given what `then` gives.
  if (Object.hasOwn(exported, "then")) {
    throw new NotKept({
      module,
      exported: "then",
      issue:
        "a module that exports then is a promise to import(), which calls it in place of giving the module",
    });
  }

  return { ...exported };
};

// The deepest an export nests. A literal as deep is no data anyone wrote, and the walk below
// is a call a level.
const deepest = 64;

// What walking an export finds: a tree if every leaf is compiled, and a member of each kind,
// with its path, for the message of an export that mixes them.
interface Found {
  readonly node: Node | undefined;
  readonly compiled: string | undefined;
  readonly buildTime: string | undefined;
}

// What the authoring modules make that a compiled module does not keep, by the key each holds
// its data under. The first that is found says what the value is.
const kinds: ReadonlyArray<readonly [key: string, what: string]> = [
  ["~strict-css/Token/set", "a dynamic property"],
  ["~strict-css/var", "a token"],
  ["~strict-css/Token", "a token group"],
  ["~strict-css/value", "a value"],
  ["~strict-css/frames", "keyframes"],
  ["~strict-css/Cond/Mark", "a mark"],
  ["~strict-css/Part/Facts", "the facts of a part"],
  ["~strict-css/Recipe/Flag", "a variant"],
  ["~strict-css/Recipe/Optional", "a variant"],
  ["~strict-css/Recipe/Default", "a variant"],
];

const factLook = "a look that reads a fact of a part, which a recipe of that part draws";

// What an object of the authoring modules is, or `undefined` for any other.
const authored = (value: Holder | ReadonlyArray<Exported>): string | undefined => {
  if (isContract(value)) return "a contract";

  if (lookIn(value) !== undefined) return factLook;

  return (
    kinds.find(([key]) => Object.hasOwn(value, key))?.[1] ??
    (Object.keys(value).some((key) => key.startsWith("~strict-css/"))
      ? "a value of the authoring modules"
      : undefined)
  );
};

const instance = (value: Holder): string => {
  const prototype: unknown = Reflect.getPrototypeOf(value);

  const made =
    Predicate.hasProperty(prototype, "constructor") && Predicate.isFunction(prototype.constructor)
      ? prototype.constructor.name
      : "";

  return made === "" ? "an object that is no plain data" : `an instance of ${made}`;
};

const isHeld = (value: Exported): value is Holder | ReadonlyArray<Exported> =>
  Predicate.isObjectOrArray(value);

const isList = (value: Holder | ReadonlyArray<Exported>): value is ReadonlyArray<Exported> =>
  Array.isArray(value);

const described = (value: Exported): string => {
  if (Predicate.isFunction(value)) {
    return /^class\b/.test(Function.prototype.toString.call(value))
      ? `the class ${value.name}`
      : "a function";
  }

  if (isHeld(value)) return authored(value) ?? (isList(value) ? "a list" : instance(value));

  if (Predicate.isNumber(value)) return `the number ${value}`;

  return Predicate.isSymbol(value)
    ? "a symbol"
    : Predicate.isBigInt(value)
      ? "a bigint"
      : "undefined";
};

const isPlain = (value: Holder): boolean => {
  const prototype = Reflect.getPrototypeOf(value);

  return (prototype === Object.prototype || prototype === null) && authored(value) === undefined;
};

// The tag of a module's namespace object: Node's, and the one Vite's runner gives its own.
const isNamespaceTag = (value: Holder | ReadonlyArray<Exported>, key: symbol): boolean =>
  key === Symbol.toStringTag &&
  Reflect.getPrototypeOf(value) === null &&
  Predicate.hasProperty(value, Symbol.toStringTag) &&
  value[Symbol.toStringTag] === "Module";

const compiled = (node: Node, what: string, path: string): Found => ({
  node,
  compiled: `${what} at ${path}`,
  buildTime: undefined,
});

const buildTime = (value: Exported, path: string): Found => ({
  node: undefined,
  compiled: undefined,
  buildTime: `${described(value)} at ${path}`,
});

// Text that is no override and holds a class: a look's own text taken out of its list, looks
// joined by hand, or an override with a word added. A build would leave its classes as they
// are, with no rule under short names.
// A class is read as a word of the text's, whatever is around it: `".x1abc"` and
// `"a:hover>.x1abc"` hold one as much as `"x1abc x2def"` does.
const classIn = (store: Store, text: string): string | undefined =>
  text.split(/[^\w-]+/).find((word) => store.atoms.has(word));

const leaf = (
  store: Store,
  module: string,
  value: string | number | boolean | null,
  path: string,
): Found => {
  if (Predicate.isString(value)) {
    if (isOverride(value)) return compiled(Node.Override({ text: value }), "an override", path);

    const className = classIn(store, value);

    if (className !== undefined) throw new LookAsText({ module, exported: path, className });

    return compiled(Node.Plain({ value }), "text", path);
  }

  // NaN and the infinities have no literal.
  return Predicate.isNumber(value) && !Number.isFinite(value)
    ? buildTime(value, path)
    : compiled(Node.Plain({ value }), Predicate.isNumber(value) ? "a number" : String(value), path);
};

const isLeaf = (value: Exported): value is string | number | boolean | null =>
  value === null ||
  Predicate.isString(value) ||
  Predicate.isNumber(value) ||
  Predicate.isBoolean(value);

// A look or a recipe, as what a compiled module holds of it. A look that reads a fact is drawn
// by a recipe alone: beside values a compiled module keeps it is `undefined`, which
// `Drawing.make` refuses, and by itself it is left out.
const made = (value: Holder | ReadonlyArray<Exported>, path: string): Found | undefined => {
  const look = lookIn(value);

  if (look !== undefined) {
    const [classes] = isList(value) ? value : [];

    return look.reads.length === 0 && Predicate.isString(classes)
      ? compiled(Node.Look({ classes }), "a look", path)
      : { node: Node.Undefined(), compiled: undefined, buildTime: undefined };
  }

  const recipe = recipeIn(value);

  return recipe === undefined
    ? undefined
    : compiled(Node.Recipe({ compiled: recipe.compiled }), "a recipe", path);
};

const walk = (
  store: Store,
  module: string,
  value: Exported,
  path: string,
  above: ReadonlySet<Exported>,
  listed = false,
): Found => {
  if (isLeaf(value)) return leaf(store, module, value, path);

  // A member that is `undefined` is data: `{ a: undefined }` has the key `a`.
  if (value === undefined && listed) {
    return compiled(Node.Plain({ value: undefined }), "undefined", path);
  }

  if (!isHeld(value)) return buildTime(value, path);

  const refuse = (issue: string): never => {
    throw new NotKept({ module, exported: path, issue });
  };

  if (above.has(value)) return refuse("it holds itself, and a literal has no way to say so");

  if (above.size >= deepest) return refuse(`it nests deeper than ${deepest} levels`);

  const found = made(value, path);

  if (found !== undefined) return found;

  if (!isList(value) && !isPlain(value)) return buildTime(value, path);

  // A key that is a symbol is no key a literal of text can write, and one left out would be
  // data lost without a word. A module's namespace (`export * as tokens`) has one, its tag
  // `Module`, which says what the object is and holds no data.
  if (Object.getOwnPropertySymbols(value).some((key) => !isNamespaceTag(value, key))) {
    return refuse("it has a key that is a symbol");
  }

  const within = new Set([...above, value]);
  const frozen = Object.isFrozen(value);

  // A getter runs where its member is read, and one that throws threw in the build's own code.
  const read = <A>(run: () => A): A => {
    try {
      return run();
    } catch (cause) {
      return refuse(`reading it threw ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  };

  // `Array.from` and not `map`, which skips a hole and leaves one in its result.
  const members = isList(value)
    ? Array.from({ length: value.length }, (_, index) => {
        const at = `${path}[${index}]`;

        return [
          String(index),
          index in value
            ? walk(
                store,
                module,
                read(() => value[index]),
                at,
                within,
                true,
              )
            : compiled(Node.Hole(), "a hole", at),
        ] as const;
      })
    : read(() => Object.entries<Exported>(value)).map(
        ([name, member]) =>
          [name, walk(store, module, member, `${path}.${name}`, within, true)] as const,
      );

  const nodes = members.flatMap(([name, each]) =>
    each.node === undefined ? [] : [[name, each.node] as const],
  );

  const whole = isList(value)
    ? Node.List({ items: nodes.map(([, node]) => node), frozen })
    : Node.Members({ entries: nodes, frozen, bare: Reflect.getPrototypeOf(value) === null });

  return {
    node: nodes.length < members.length ? undefined : whole,
    compiled: members.find(([, each]) => each.compiled !== undefined)?.[1].compiled,
    buildTime: members.find(([, each]) => each.buildTime !== undefined)?.[1].buildTime,
  };
};

// Whether a node holds a look that reads a fact, which a compiled module has as `undefined`.
const soft: (node: Node) => boolean = Node.$match({
  Look: () => false,
  Recipe: () => false,
  Override: () => false,
  Plain: () => false,
  Undefined: () => true,
  Hole: () => false,
  Same: () => false,
  List: ({ items }) => items.some((item) => soft(item)),
  Members: ({ entries }) => entries.some(([, member]) => soft(member)),
});

/** What a module's exports come to. */
export interface Classified {
  /** The exports a compiled module keeps. */
  readonly exports: Exports;
  /** Those it leaves out, each with what it is. */
  readonly left: ReadonlyArray<readonly [string, string]>;
}

/**
 * The exports of a module that a compiled module keeps, and those it leaves out, each with what
 * it is. An export with nothing a compiled module keeps is left out; one that holds both a value
 * it keeps and one that exists while styles are built is `MixedExport`.
 */
export const classify = (store: Store, module: string, exported: Holder): Classified => {
  const exports: Array<readonly [string, Node]> = [];
  const left: Array<readonly [string, string]> = [];
  // The first export that is each object, where its name can be written as a binding.
  const first = new Map<Exported, string>();

  for (const name of Object.keys(exported)) {
    const value = exported[name];
    const earlier = first.get(value);

    const node =
      earlier === undefined ? keptOf(store, module, name, value) : Node.Same({ as: earlier });

    if (node === undefined) {
      left.push([name, leftAs(store, module, name, value)]);

      continue;
    }

    exports.push([name, node]);

    if (earlier === undefined && isHeld(value) && bound(name)) first.set(value, name);
  }

  return { exports, left };
};

// What a compiled module keeps of one export, or `undefined` for one it leaves out. An export
// that holds both a value it keeps and one that exists while styles are built is refused.
const keptOf = (store: Store, module: string, name: string, value: Exported): Node | undefined => {
  const found = walk(store, module, value, name, new Set());

  // An empty list and an empty object are data; looks that all read a fact are not.
  const kept = found.compiled !== undefined || (found.node !== undefined && !soft(found.node));

  if (found.node !== undefined && kept) return found.node;

  if (found.compiled !== undefined && found.buildTime !== undefined) {
    throw new MixedExport({
      module,
      exported: name,
      compiled: found.compiled,
      buildTime: found.buildTime,
    });
  }

  return undefined;
};

// What an export a compiled module leaves out is, for the message of a module that imports it.
const leftAs = (store: Store, module: string, name: string, value: Exported): string => {
  const plain = isHeld(value) && authored(value) === undefined && recipeIn(value) === undefined;

  return plain && (isList(value) || isPlain(value))
    ? `${isList(value) ? "a list" : "an object"} that holds ${walk(store, module, value, name, new Set()).buildTime ?? factLook}`
    : described(value);
};

const rowClasses = (rows: Rows): ReadonlyArray<string> =>
  Predicate.isString(rows) ? [rows] : Object.values(rows).flatMap(rowClasses);

/** Every class list a node holds, each as often as it is written. */
export const listsOf: (node: Node) => ReadonlyArray<string> = Node.$match({
  Look: ({ classes }) => [classes],
  Recipe: ({ compiled: [base, , , tables] }) => [
    base,
    ...tables.flatMap(([, rows]) => rowClasses(rows)),
  ],
  Override: ({ text }) => [text],
  Plain: () => [],
  Undefined: () => [],
  Hole: () => [],
  // Its classes are written once, where the export it is the same as is written.
  Same: () => [],
  List: ({ items }) => items.flatMap((item) => listsOf(item)),
  Members: ({ entries }) => entries.flatMap(([, member]) => listsOf(member)),
});

export const classesOf = (node: Node): ReadonlyArray<string> =>
  listsOf(node).flatMap((list) => list.split(" "));

/** Every class some exports hold, each as often as it is written. A row's space is no class. */
export const held = (exports: Exports): ReadonlyArray<string> =>
  exports.flatMap(([, node]) => classesOf(node)).filter((name) => name !== "");

const recipesOf = (exports: Exports): ReadonlyArray<Compiled> => {
  const read: (node: Node) => ReadonlyArray<Compiled> = Node.$match({
    Look: () => [],
    Recipe: ({ compiled }) => [compiled],
    Override: () => [],
    Plain: () => [],
    Undefined: () => [],
    Hole: () => [],
    Same: () => [],
    List: ({ items }) => items.flatMap((item) => read(item)),
    Members: ({ entries }) => entries.flatMap(([, member]) => read(member)),
  });

  return exports.flatMap(([, node]) => read(node));
};

/** The custom properties the recipes of some exports write a dynamic prop to. */
export const dynamicsOf = (exports: Exports): ReadonlyArray<string> =>
  recipesOf(exports).flatMap(([, , , , dynamic]) =>
    Object.values(dynamic ?? {}).map(([property]) => property),
  );

/** How a build writes what it names. Hashed names write each as it is. */
export interface Rename {
  /** Classes with a space between, and before them in a recipe's row. */
  readonly classes: (text: string) => string;
  /** The expression a caller's whole override must match. */
  readonly contract: (allowed: RegExp) => string;
  /** In a Vite build, a reference to a shared expression. */
  readonly share?: (expression: string) => string | undefined;
  /** The custom property a dynamic prop is written to. */
  readonly custom: (property: string) => string;
}

export const asIs: Rename = {
  classes: (text) => text,
  contract: String,
  custom: (property) => property,
};

const identifier = /^[A-Za-z_$][\w$]*$/;

// Names an export may have through `export { x as name }` and a binding may not.
const reserved = new Set(
  "await break case catch class const continue debugger delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield".split(
    " ",
  ),
);

// `__proto__: value` in a literal sets the prototype and makes no key: an own key of that name
// is written computed. `bare` is for the rows of a table, which set the prototype on purpose.
const members = (entries: ReadonlyArray<readonly [string, string]>, bare = ""): string =>
  entries.length === 0 && bare === ""
    ? "{}"
    : `{ ${[
        ...(bare === "" ? [] : [bare]),
        ...entries.map(
          ([name, value]) =>
            `${name === "__proto__" ? '["__proto__"]' : identifier.test(name) ? name : JSON.stringify(name)}: ${value}`,
        ),
      ].join(", ")} }`;

// Rows under a variant's cases are written with no prototype, which a literal says with
// `__proto__: null`: the runtime reads a case as a property.
const rowsText = (rows: Rows, rename: Rename): string =>
  Predicate.isString(rows)
    ? JSON.stringify(rename.classes(rows))
    : members(
        Object.entries(rows).map(([name, inside]) => [name, rowsText(inside, rename)] as const),
        "__proto__: null",
      );

// A look and a recipe are marked as what `Drawing.make` draws, as `Look.make` and
// `Recipe.make` give them. `whole` is the name the module declares `wholly` under. The call is
// marked as one a bundler may drop with an export no module reads.
const ice = (text: string, whole: string): string => `/* @__PURE__ */ ${whole}(${text})`;

// What a compiled module marks its looks and recipes with: one import a module.
const wholly = (whole: string): string =>
  `import { compiled as ${whole} } from "@kutur-kit/strict-css/Drawing";`;

// A recipe: `[base, allowed, defaults, tables, dynamic, states, writes]`, written to the last member it
// has: the runtime reads one left out as one that holds nothing.
const recipeText = (
  [base, allowed, defaults, tables, dynamic, states, writes]: Compiled,
  rename: Rename,
): string => {
  const shared = (text: string) => rename.share?.(text) ?? text;

  const written: Array<string | undefined> = [
    JSON.stringify(rename.classes(base)),
    shared(rename.contract(allowed)),
    Object.keys(defaults).length === 0
      ? undefined
      : members(Object.entries(defaults).map(([name, value]) => [name, JSON.stringify(value)])),
    tables.length === 0
      ? undefined
      : `[${tables
          .map(([variants, rows]) =>
            shared(`[${JSON.stringify(variants)}, ${rowsText(rows, rename)}]`),
          )
          .join(", ")}]`,
    dynamic === undefined
      ? undefined
      : members(
          Object.entries(dynamic).map(([prop, [property, unit]]) => [
            prop,
            JSON.stringify([rename.custom(property), unit]),
          ]),
        ),
    states === undefined ? undefined : shared(String(states)),
    writes === undefined ? undefined : shared(String(writes)),
  ];

  while (written.at(-1) === undefined) written.pop();

  return `[${written.map((member) => member ?? "undefined").join(", ")}]`;
};

/** Tables and checks worth extracting from the compiled recipes. */
export const repeatedOf = (
  modules: ReadonlyArray<Exports>,
  rename: Rename,
): ReadonlySet<string> => {
  const seen = new Set<string>();
  const repeated = new Set<string>();

  const share = (text: string): string => {
    if (text !== "/^$/" && seen.has(text)) repeated.add(text);

    seen.add(text);

    return text;
  };

  const counting = { ...rename, share };

  for (const exports of modules) {
    for (const recipe of recipesOf(exports)) recipeText(recipe, counting);
  }

  return repeated;
};

// Whether an export is written `export const name = …`, so that a later export can name it.
const bound = (name: string): boolean =>
  name !== "default" && identifier.test(name) && !reserved.has(name);

const literal = (node: Node, rename: Rename, whole: string): string =>
  Node.$match(node, {
    Look: ({ classes }) => ice(`[${JSON.stringify(rename.classes(classes))}]`, whole),
    Recipe: ({ compiled: recipe }) => ice(recipeText(recipe, rename), whole),
    Override: ({ text }) => JSON.stringify(rename.classes(text)),
    // JSON has no `undefined` and no negative zero.
    Plain: ({ value }) =>
      value === undefined ? "undefined" : Object.is(value, -0) ? "-0" : JSON.stringify(value),
    Undefined: () => "undefined",
    Hole: () => "",
    Same: ({ as }) => as,
    // A hole is the place between two commas, and a last one needs a comma after it.
    List: ({ items, frozen }) =>
      iced(
        `[${items.map((item) => literal(item, rename, whole)).join(", ")}${items.at(-1)?._tag === "Hole" ? "," : ""}]`,
        frozen,
      ),
    Members: ({ entries, frozen, bare }) =>
      iced(
        members(
          entries.map(([name, member]) => [name, literal(member, rename, whole)]),
          bare === true ? "__proto__: null" : "",
        ),
        frozen,
      ),
  });

// What the style module froze is frozen in the compiled one: a view that writes to it throws in
// both.
const iced = (text: string, frozen: boolean | undefined): string =>
  frozen === true ? `Object.freeze(${text})` : text;

const base64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// One number of a source map's mappings.
const vlq = (value: number): string => {
  let rest = value < 0 ? (-value << 1) | 1 : value << 1;
  let out = "";

  do {
    const digit = rest & 31;

    rest >>>= 5;
    out += base64[rest > 0 ? digit | 32 : digit] ?? "";
  } while (rest > 0);

  return out;
};

/** A position in a source, both counted from zero. */
export interface Position {
  readonly line: number;
  readonly column: number;
  /** Which of the map's sources. */
  readonly source?: number;
}

/** A source map of generated text whose marked places each point into a source. */
export const sourceMap = (
  file: string,
  sources: ReadonlyArray<{ readonly name: string; readonly content: string | undefined }>,
  /** By generated line: each marked column and the position it points to. */
  lines: ReadonlyArray<ReadonlyArray<readonly [number, Position]>>,
): string => {
  const last = { line: 0, column: 0, source: 0 };

  const mappings = lines
    .map((marks) => {
      let column = 0;

      return marks
        .map(([generated, position]) => {
          const source = position.source ?? 0;

          const segment =
            vlq(generated - column) +
            vlq(source - last.source) +
            vlq(position.line - last.line) +
            vlq(position.column - last.column);

          column = generated;
          last.source = source;
          last.line = position.line;
          last.column = position.column;

          return segment;
        })
        .join(",");
    })
    .join(";");

  return JSON.stringify({
    version: 3,
    file,
    sources: sources.map((source) => source.name),
    sourcesContent: sources.map((source) => source.content ?? null),
    names: [],
    mappings,
  });
};

/** Where a module's source declares an export, or its first line if the text does not say. */
export const declared = (source: string, name: string): Position => {
  const pattern =
    name === "default"
      ? /^[ \t]*export\s+default\b/m
      : new RegExp(
          String.raw`^[ \t]*export\s+(?:declare\s+)?(?:const|let|var|function\*?|async\s+function\*?|class)\s+${name.replaceAll("$", String.raw`\$`)}\b`,
          "m",
        );

  const index = identifier.test(name) ? (pattern.exec(source)?.index ?? -1) : -1;

  if (index < 0) return { line: 0, column: 0 };

  const before = source.slice(0, index);

  return { line: before.split("\n").length - 1, column: 0 };
};

/** A compiled module: its code, and a source map from each export to its declaration. */
export interface Printed {
  readonly code: string;
  readonly map: string;
}

// A Vite build can import the same expression from several modules. The checks use
// neither the global nor the sticky flag, so checking one never advances the next.
const moduleBindings = (rename: Rename, taken: ReadonlySet<string>) => {
  const share = rename.share;

  if (share === undefined) return { rename, lines: () => [] };

  const imports = new Map<string, string>();
  let next = 0;

  const binding = (text: string): string => {
    const id = share(text);

    if (id === undefined) return text;

    const known = imports.get(id);

    if (known !== undefined) return known;

    while (taken.has(`c${next}`)) next++;

    const local = `c${next++}`;

    imports.set(id, local);

    return local;
  };

  const lines = () =>
    [...imports].map(([id, local]) => `import ${local} from ${JSON.stringify(id)};`);

  return { rename: { ...rename, share: binding }, lines };
};

/**
 * The compiled module's text: one line an export, and the import of `Drawing.compiled` where it
 * holds a look or a recipe. `source` is the style module's own text, for the map.
 *
 * An export that exists while styles are built is `undefined`. It is there under its name, so a
 * module that hands it on with `export { name } from` links: a style module that imports it
 * from there runs the modules as they were authored, and has it.
 */
export const print = (
  kept: Exports,
  left: ReadonlyArray<string>,
  rename: Rename,
  file: string,
  source: string | undefined,
): Printed => {
  const exports: Exports = [...kept, ...left.map((name) => [name, Node.Undefined()] as const)];

  // A name no export has: an export under a name that is no identifier is bound as `_3`.
  const taken = new Set(exports.map(([name]) => name));

  const whole = ["f", ...exports.map((_, index) => `f${index}`), ""].find(
    (name) => !taken.has(name),
  );

  const bindings = moduleBindings(rename, taken);

  const written = exports.map(([name, node], index) => {
    const value = literal(node, bindings.rename, whole ?? "f");

    if (name === "default") return `export default ${value};`;

    return bound(name)
      ? `export const ${name} = ${value};`
      : `const _${index} = ${value};\nexport { _${index} as ${JSON.stringify(name)} };`;
  });

  // Imported first, and only by a module that holds a look or a recipe.
  const frozen = written.some((line) => line.includes(`${whole}(`));
  const imports = frozen ? [wholly(whole ?? "f"), ...bindings.lines()] : [];
  const lines = [...imports, ...written];

  const marks = [
    // Imports point at no declaration.
    ...imports.map(() => []),
    ...exports.flatMap(([name], index) => {
      const position = declared(source ?? "", name);
      const mark: ReadonlyArray<readonly [number, Position]> = [[0, position]];

      // An export under a name that is no identifier takes two lines.
      return (written[index] ?? "").includes("\n") ? [mark, mark] : [mark];
    }),
  ];

  return {
    code: lines.length === 0 ? "export {};\n" : `${lines.join("\n")}\n`,
    map: sourceMap(file, [{ name: file, content: source }], marks),
  };
};
