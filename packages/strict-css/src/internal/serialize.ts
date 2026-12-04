// From what a style module exports to the module a bundle holds: the exports as literals and
// nothing else. A look is its tokens, a part its two expressions, a dynamic property its name
// and unit; a token, a value, keyframes, a condition, facts and a function exist while styles
// are built and are left out.

import type { Store } from "./registry.ts";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { LookAsText, MixedExport } from "./errors.ts";

/** A compiled export, as data: what a manifest holds and what a build names again. */
export type Node = Data.TaggedEnum<{
  Look: { readonly text: string };
  Part: { readonly text: string };
  /** A dynamic property: its custom property and its unit, `--name|unit`, under `~set`. */
  Dynamic: { readonly text: string };
  Plain: { readonly value: string | number | boolean | null };
  /** A hole in a list of looks. */
  Undefined: {};
  List: { readonly items: ReadonlyArray<Node> };
  Members: { readonly entries: ReadonlyArray<readonly [string, Node]> };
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

// What walking an export finds: a tree if every leaf is compiled, and a member of each kind,
// with its path, for the message of an export that mixes them.
interface Found {
  readonly node: Node | undefined;
  readonly compiled: string | undefined;
  readonly buildTime: string | undefined;
}

const brand = "~strict-css/";

// What the authoring modules make that a compiled module does not keep, by the key each has.
const kinds = {
  value: "a token or a value",
  cond: "a condition",
  when: "a value under a condition",
  frames: "keyframes",
  facts: "the facts of a part",
} as const;

const isKind = (name: string): name is keyof typeof kinds => Object.hasOwn(kinds, name);

// What an object or a function of the authoring modules is, or `undefined` for any other.
const authored = (keys: ReadonlyArray<string>): string | undefined => {
  const marked = keys.find((key) => key.startsWith(brand));
  const name = marked?.slice(brand.length) ?? "";

  if (marked === undefined) return undefined;

  return isKind(name) ? kinds[name] : "a value of the authoring modules";
};

const instance = (value: Holder): string => {
  const prototype: unknown = Reflect.getPrototypeOf(value);

  const made =
    Predicate.hasProperty(prototype, "constructor") && Predicate.isFunction(prototype.constructor)
      ? prototype.constructor.name
      : "";

  return made === "" ? "an object that is no plain data" : `an instance of ${made}`;
};

const described = (value: Exported): string => {
  if (Predicate.isFunction(value)) {
    return (
      authored(Object.keys(value)) ??
      (/^class\b/.test(Function.prototype.toString.call(value))
        ? `the class ${value.name}`
        : "a function")
    );
  }

  if (isHeld(value)) {
    return isList(value) ? "a list" : (authored(Object.keys(value)) ?? instance(value));
  }

  if (Predicate.isNumber(value)) return `the number ${value}`;

  return Predicate.isSymbol(value)
    ? "a symbol"
    : Predicate.isBigInt(value)
      ? "a bigint"
      : "undefined";
};

const isPlain = (value: Holder): boolean => {
  const prototype = Reflect.getPrototypeOf(value);

  return (
    (prototype === Object.prototype || prototype === null) &&
    !Object.keys(value).some((key) => key.startsWith(brand))
  );
};

// A dynamic property holds the text a compiled module has of it: the custom property and its
// unit.
const dynamicText = (value: Holder): string | undefined => {
  const text = value["~set"];

  return Predicate.isString(text) ? text : undefined;
};

const isList = (value: Holder | ReadonlyArray<Exported>): value is ReadonlyArray<Exported> =>
  Array.isArray(value);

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

// Text that is no look and holds a look's class: looks joined by hand, or a look with a word
// added. A build would leave its classes as they are, with no rule under short names.
const classIn = (store: Store, text: string): string | undefined =>
  text.split(/\s+/).find((word) => store.atoms.has(word));

const leaf = (
  store: Store,
  module: string,
  value: string | number | boolean | null,
  path: string,
): Found => {
  if (Predicate.isString(value)) {
    if (store.looks.has(value)) return compiled(Node.Look({ text: value }), "a look", path);

    if (store.parts.has(value)) return compiled(Node.Part({ text: value }), "a part", path);

    const className = classIn(store, value);

    if (className !== undefined) throw new LookAsText({ module, exported: path, className });

    return compiled(Node.Plain({ value }), "text", path);
  }

  // NaN and the infinities have no literal a manifest can hold.
  return Predicate.isNumber(value) && !Number.isFinite(value)
    ? buildTime(value, path)
    : compiled(Node.Plain({ value }), Predicate.isNumber(value) ? "a number" : String(value), path);
};

const isHeld = (value: Exported): value is Holder | ReadonlyArray<Exported> =>
  Predicate.isObjectOrArray(value);

const isLeaf = (value: Exported): value is string | number | boolean | null =>
  value === null ||
  Predicate.isString(value) ||
  Predicate.isNumber(value) ||
  Predicate.isBoolean(value);

const walk = (
  store: Store,
  module: string,
  value: Exported,
  path: string,
  above: ReadonlySet<Exported>,
  listed = false,
): Found => {
  if (isLeaf(value)) return leaf(store, module, value, path);

  // A hole in a list, as a list of looks has: `[base, undefined, accent]`.
  if (value === undefined && listed) return compiled(Node.Undefined(), "a hole", path);

  if (!isHeld(value) || above.has(value)) return buildTime(value, path);

  const dynamic = isList(value) ? undefined : dynamicText(value);

  if (dynamic !== undefined) {
    return compiled(Node.Dynamic({ text: dynamic }), "a dynamic property", path);
  }

  if (!isList(value) && !isPlain(value)) return buildTime(value, path);

  const within = new Set([...above, value]);

  const found = isList(value)
    ? value.map(
        (item, index) =>
          [String(index), walk(store, module, item, `${path}[${index}]`, within, true)] as const,
      )
    : Object.entries<Exported>(value).flatMap(([name, member]) =>
        member === undefined
          ? []
          : [[name, walk(store, module, member, `${path}.${name}`, within)] as const],
      );

  const nodes = found.flatMap(([name, each]) =>
    each.node === undefined ? [] : [[name, each.node] as const],
  );

  const whole = isList(value)
    ? Node.List({ items: nodes.map(([, node]) => node) })
    : Node.Members({ entries: nodes });

  return {
    node: nodes.length < found.length ? undefined : whole,
    compiled: found.find(([, each]) => each.compiled !== undefined)?.[1].compiled,
    buildTime: found.find(([, each]) => each.buildTime !== undefined)?.[1].buildTime,
  };
};

/** What a module's exports come to. */
export interface Classified {
  /** The exports a compiled module keeps. */
  readonly exports: Exports;
  /** Those it leaves out, each with what it is. */
  readonly left: ReadonlyArray<readonly [string, string]>;
}

/**
 * The exports of a module that a compiled module keeps, and those it leaves out, each with what
 * it is. An export all of whose leaves are build-time is left out; one that mixes the two is
 * `MixedExport`.
 */
export const classify = (store: Store, module: string, exported: Holder): Classified => {
  const exports: Array<readonly [string, Node]> = [];
  const left: Array<readonly [string, string]> = [];

  for (const name of Object.keys(exported)) {
    const value = exported[name];
    const found = walk(store, module, value, name, new Set());

    if (found.node !== undefined) {
      exports.push([name, found.node]);

      continue;
    }

    if (found.compiled !== undefined && found.buildTime !== undefined) {
      throw new MixedExport({
        module,
        exported: name,
        compiled: found.compiled,
        buildTime: found.buildTime,
      });
    }

    const listed = Array.isArray(value);
    const holds = isHeld(value) && (isList(value) || isPlain(value)) ? found.buildTime : undefined;

    left.push([
      name,
      holds === undefined
        ? described(value)
        : `${listed ? "a list" : "an object"} that holds ${holds}`,
    ]);
  }

  return { exports, left };
};

/** Every leaf of a node, in order. */
export const leaves: (node: Node) => ReadonlyArray<Node> = Node.$match({
  Look: (node) => [node],
  Part: (node) => [node],
  Dynamic: (node) => [node],
  Plain: (node) => [node],
  Undefined: (node) => [node],
  List: ({ items }) => items.flatMap((item) => leaves(item)),
  Members: ({ entries }) => entries.flatMap(([, member]) => leaves(member)),
});

/** Every look string of some exports, each as often as it is held. */
export const looksOf = (exports: Exports): ReadonlyArray<string> =>
  exports.flatMap(([, node]) =>
    leaves(node).flatMap((each) => (Node.$is("Look")(each) ? [each.text] : [])),
  );

/** How a build writes each kind of leaf. Hashed names write each as it is. */
export interface Rename {
  readonly look: (text: string) => string;
  readonly part: (text: string) => string;
  readonly dynamic: (text: string) => string;
}

export const asIs: Rename = { look: (text) => text, part: (text) => text, dynamic: (text) => text };

const identifier = /^[A-Za-z_$][\w$]*$/;

// Names an export may have through `export { x as name }` and a binding may not.
const reserved = new Set(
  "await break case catch class const continue debugger delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield".split(
    " ",
  ),
);

const literal = (node: Node, rename: Rename): string =>
  Node.$match(node, {
    Look: ({ text }) => JSON.stringify(rename.look(text)),
    Part: ({ text }) => JSON.stringify(rename.part(text)),
    Dynamic: ({ text }) => `{ "~set": ${JSON.stringify(rename.dynamic(text))} }`,
    Plain: ({ value }) => JSON.stringify(value),
    Undefined: () => "undefined",
    List: ({ items }) => `[${items.map((item) => literal(item, rename)).join(", ")}]`,
    Members: ({ entries }) =>
      entries.length === 0
        ? "{}"
        : `{ ${entries
            .map(
              ([name, member]) =>
                `${identifier.test(name) ? name : JSON.stringify(name)}: ${literal(member, rename)}`,
            )
            .join(", ")} }`,
  });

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

/**
 * The compiled module's text: one line an export, no import and no call. `source` is the style
 * module's own text, for the map.
 */
export const print = (
  exports: Exports,
  rename: Rename,
  file: string,
  source: string | undefined,
): Printed => {
  const lines = exports.map(([name, node], index) => {
    const value = literal(node, rename);

    if (name === "default") return `export default ${value};`;

    return identifier.test(name) && !reserved.has(name)
      ? `export const ${name} = ${value};`
      : `const _${index} = ${value};\nexport { _${index} as ${JSON.stringify(name)} };`;
  });

  const marks = exports.flatMap(([name], index) => {
    const position = declared(source ?? "", name);
    const mark: ReadonlyArray<readonly [number, Position]> = [[0, position]];

    // An export under a name that is no identifier takes two lines.
    return (lines[index] ?? "").includes("\n") ? [mark, mark] : [mark];
  });

  return {
    code: lines.length === 0 ? "export {};\n" : `${lines.join("\n")}\n`,
    map: sourceMap(file, [{ name: file, content: source }], marks),
  };
};
