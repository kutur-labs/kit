// Generates src/internal/properties.ts, the table of every longhand a look sets, from the W3C's
// data of CSS (@webref/css) and what scripts/by-hand.ts adds to it.
//
//   node scripts/properties.ts            writes the table and the keys
//   node scripts/properties.ts --report   prints what is typed by hand, untyped and excluded
//
// test/properties.test.ts fails when the committed table is not what this writes.
//
// A longhand is typed from its grammar. Each alternative is a set of keywords written out, a
// value type a kind of `Css` stands for, a list of those (`Css.list`) or a sequence of them
// (`Css.seq`). An alternative that is none of them is in scripts/by-hand.ts, covered by a
// constructor or named as untyped; one that is in neither fails the run.

import type { Kind } from "../src/Css.ts";
import type { Range } from "../src/internal/table.ts";

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { definitionSyntax } from "css-tree";

import {
  added,
  also,
  byHand,
  excluded,
  excludedBeyond,
  kindsBeyond,
  grouped,
  makers,
  physicalWords,
  terminals,
  untyped,
  whole,
  type ByHand,
  type Stands,
} from "./by-hand.ts";
import { drawStages } from "./engine-drawn.ts";
import { leastId, leastOf, sequenceId } from "./engine-values.ts";
import {
  answersOf,
  engineNames,
  listed,
  titled,
  type Answers,
  type Discovered,
  type Engine,
} from "./engines-data.ts";

type Node = definitionSyntax.DSNode;

type Group = Extract<Node, { readonly type: "Group" }>;

type Multiplier = Extract<Node, { readonly type: "Multiplier" }>;

interface Feature {
  readonly name: string;
  readonly syntax?: string;
  readonly legacyAliasOf?: string;
  readonly longhands?: ReadonlyArray<string>;
  readonly logicalPropertyGroup?: string;
  /** The property whose grammar this one has: a legacy name the engines read in its place. */
  readonly origin?: string;
}

interface Data {
  readonly properties: ReadonlyArray<Feature>;
  readonly types: ReadonlyArray<Feature>;
  readonly functions: ReadonlyArray<Feature>;
}

/** One place of a sequence: the kinds and the keywords written there. */
export interface Slot {
  readonly kinds: ReadonlyArray<string>;
  readonly words: ReadonlyArray<string>;
  readonly range?: Range;
}

/** Values one after another, one slot each. */
export type Sequence = ReadonlyArray<Slot>;

/** A list of values a property takes: what joins them, how many, and what each is. */
export interface Many extends Slot {
  readonly sep: "," | " ";
  readonly min: number;
  readonly max?: number;
  readonly seqs?: ReadonlyArray<Sequence>;
  /** The engines that read a list in the property, where fewer do than read the property. */
  readonly engines?: string;
}

/** One longhand as the table has it. */
export interface Row extends Slot {
  readonly name: string;
  /** The property's name in CSS, or `""` for a key the data has no longhand for. */
  readonly css: string;
  readonly key: string;
  readonly frames: boolean;
  readonly many?: Many;
  readonly seqs?: ReadonlyArray<Sequence>;
  /** The parts of the grammar typed by hand, and the parts that are untyped. */
  readonly byHand: ReadonlyArray<string>;
  readonly untyped: ReadonlyArray<string>;
  /** What of the parts typed by hand no constructor writes. */
  readonly lacks?: string;
  /** The engines that read the property, where not every one does. */
  readonly engines?: string;
  /** The keywords some engines read and some do not, each with the engines that do. */
  readonly some?: Readonly<Record<string, string>>;
  /** The kinds fewer engines read than read the property, each with the engines that do. */
  readonly kindsBy?: Readonly<Record<string, string>>;
  /** The same of the sequences, by each one's place among `seqs`. */
  readonly seqsBy?: Readonly<Record<string, string>>;
  /** The keywords of the grammar no engine reads. */
  readonly unread?: ReadonlyArray<string>;
  /** The physical keywords dropped, each with the flow-relative one a look writes. */
  readonly physical?: Readonly<Record<string, string>>;
  /** The prefixed name the stylesheet writes, for a property no engine reads by another. */
  readonly prefixed?: string;
}

/** Why a property of the data is no key of a look. */
export interface Out {
  readonly css: string;
  readonly why:
    | "alias"
    | "shorthand"
    | "physical"
    | "part"
    | "excluded"
    | "unread"
    | "sets"
    | "vendor";
  readonly reason: string;
  /** What is written in its place, where a sentence says so. */
  readonly write?: string;
}

export interface Generated {
  readonly rows: ReadonlyArray<Row>;
  readonly out: ReadonlyArray<Out>;
  readonly text: string;
  readonly keys: Readonly<Record<string, string>>;
  /** The rows as the data alone gives them, before an engine is asked. */
  readonly draft: ReadonlyArray<Row>;
  /** The prefixed name written before a property, for the engines that read it alone. */
  readonly twins: Readonly<Record<string, string>>;
  /** The prefixed name written in place of a property, where no engine reads another. */
  readonly alone: Readonly<Record<string, string>>;
}

// The data, read once, and its grammars as they are parsed.
interface Context {
  readonly types: ReadonlyMap<string, string>;
  readonly properties: ReadonlyMap<string, Feature>;
  readonly parsed: Map<string, Node>;
}

const here = import.meta.dirname;

const target = path.join(here, "..", "src", "internal", "properties.ts");

const keyFile = path.join(here, "property-keys.json");

/** A finite grammar is written out as keywords up to this many. */
const limit = 128;

/** A grammar is written as sequences up to this many, each of this many slots at most. */
const most = 24;

const longest = 6;

const wide = ["inherit", "initial", "unset", "revert", "revert-layer", "revert-rule"];

/** The value types whose numbers a range holds. */
const ranged = ["length", "length-percentage", "number", "integer", "percentage", "time"];

export const camel = (css: string): string =>
  css.replaceAll(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

// A record less its members that are `undefined`.
const compact = <T extends object>(record: { readonly [K in keyof T]: T[K] | undefined }): T =>
  // SAFETY: every member left is one of `T`, and each member of `T` that is gone was undefined,
  // so it is optional in `T` wherever this is called.
  Object.fromEntries(Object.entries(record).filter(([, member]) => member !== undefined)) as T;

const load = (): Data => {
  const file = createRequire(import.meta.url).resolve("@webref/css/css.json");

  // SAFETY: the package's own file, whose members its README gives; every field read is
  // optional or a name.
  return JSON.parse(readFileSync(file, "utf8")) as Data;
};

const contextOf = (data: Data): Context => {
  const types = new Map<string, string>();

  for (const feature of [...data.types, ...data.functions]) {
    if (feature.syntax !== undefined && !types.has(feature.name)) {
      types.set(feature.name, feature.syntax);
    }
  }

  return {
    types,
    properties: new Map(data.properties.map((property) => [property.name, property])),
    parsed: new Map(),
  };
};

const parse = (context: Context, syntax: string): Node => {
  const known = context.parsed.get(syntax);

  if (known !== undefined) return known;

  const node = definitionSyntax.parse(syntax);

  context.parsed.set(syntax, node);

  return node;
};

// A mark on a key, which is no kind of value: keyframes, and what of an anchor the key reads.
const isMark = (kind: string): boolean => kind.startsWith("~");

const isTerminal = (node: Node): boolean =>
  node.type === "Type" && Object.hasOwn(terminals, node.name);

// The grammar a type or a property that stands for no kind names, read once along one way.
const referred = (
  context: Context,
  node: Node,
  seen: ReadonlyArray<string>,
): { readonly node: Node; readonly seen: ReadonlyArray<string> } | undefined => {
  if ((node.type !== "Type" && node.type !== "Property") || isTerminal(node)) return undefined;

  const name = node.type === "Type" ? node.name : `'${node.name}'`;

  const syntax =
    node.type === "Type" ? context.types.get(node.name) : context.properties.get(node.name)?.syntax;

  if (syntax === undefined || seen.includes(name)) return undefined;

  return { node: parse(context, syntax), seen: [...seen, name] };
};

const join = (a: string, b: string, sep = " "): string => [a, b].filter((s) => s !== "").join(sep);

const product = (
  a: ReadonlyArray<string>,
  b: ReadonlyArray<string>,
  sep = " ",
): ReadonlyArray<string> => a.flatMap((x) => b.map((y) => join(x, y, sep)));

// Every order of some parts, the grammar's own first. More than four parts are left in the
// grammar's order: their orders are more than a key's keywords can be.
const orders = <T>(parts: ReadonlyArray<T>): ReadonlyArray<ReadonlyArray<T>> => {
  if (parts.length < 2 || parts.length > 4) return [parts];

  return parts.flatMap((part, index) =>
    orders(parts.filter((_, at) => at !== index)).map((rest) => [part, ...rest]),
  );
};

// --- A grammar as keywords -------------------------------------------------------------------------

const combinedWords = (
  combinator: Group["combinator"],
  parts: ReadonlyArray<ReadonlyArray<string>>,
): ReadonlyArray<string> => {
  if (combinator === "|") return [...new Set(parts.flat())];

  // `a || b` is one or more of them, in any order: every order where that is few enough to
  // write out, and the grammar's own order where it is not.
  if (combinator === "||") {
    const ordered = (order: ReadonlyArray<ReadonlyArray<string>>): ReadonlyArray<string> =>
      order
        .reduce<ReadonlyArray<string>>((sofar, part) => product(sofar, ["", ...part]), [""])
        .filter((text) => text !== "");

    const every = [...new Set(orders(parts).flatMap((order) => ordered(order)))];

    return every.length > limit ? ordered(parts) : every;
  }

  return parts.reduce<ReadonlyArray<string>>((sofar, part) => product(sofar, part), [""]);
};

const repeatedWords = (
  node: Multiplier,
  term: ReadonlyArray<string>,
): ReadonlyArray<string> | undefined => {
  const all: Array<string> = [];
  let repeated: ReadonlyArray<string> = [""];

  for (let count = 0; count <= node.max; count += 1) {
    if (count >= node.min) all.push(...repeated);

    repeated = product(repeated, term, node.comma ? ", " : " ");

    if (repeated.length > limit) return undefined;
  }

  return [...new Set(all)];
};

const groupWords = (
  context: Context,
  node: Group,
  seen: ReadonlyArray<string>,
): ReadonlyArray<string> | undefined => {
  const parts: Array<ReadonlyArray<string>> = [];

  for (const term of node.terms) {
    const part = expand(context, term, seen);

    if (part === undefined) return undefined;

    parts.push(part);
  }

  return combinedWords(node.combinator, parts);
};

// The keywords a grammar comes to, where it is finite and short; `undefined` where it is not.
// `""` among them is the grammar left out.
const expand = (
  context: Context,
  node: Node,
  seen: ReadonlyArray<string> = [],
): ReadonlyArray<string> | undefined => {
  if (node.type === "Keyword") return [node.name];

  const inner = referred(context, node, seen);

  if (inner !== undefined) return expand(context, inner.node, inner.seen);

  let all: ReadonlyArray<string> | undefined;

  if (node.type === "Group") all = groupWords(context, node, seen);

  if (node.type === "Multiplier" && node.max > 0 && node.max <= 4) {
    const term = expand(context, node.term, seen);

    all = term === undefined ? undefined : repeatedWords(node, term);
  }

  return all === undefined || all.length > limit ? undefined : all;
};

// The alternatives of a grammar, each type that stands for no kind read through to its own.
const alternatives = (
  context: Context,
  node: Node,
  seen: ReadonlyArray<string> = [],
): ReadonlyArray<Node> => {
  if (node.type === "Group" && node.combinator === "|") {
    return node.terms.flatMap((term) => alternatives(context, term, seen));
  }

  const [only] = node.type === "Group" && node.terms.length === 1 ? node.terms : [];

  if (only !== undefined) return alternatives(context, only, seen);

  const inner = referred(context, node, seen);

  return inner === undefined ? [node] : alternatives(context, inner.node, inner.seen);
};

// --- Ranges ----------------------------------------------------------------------------------------

const bound = (given: number | string | null): number | undefined => {
  if (given === null) return undefined;

  const number = Number.parseFloat(String(given));

  return Number.isFinite(number) ? number : undefined;
};

// The numbers a value type reads, as the grammar bounds them: `<length [0,∞]>`.
const rangeOf = (node: Node): Range | undefined => {
  if (node.type !== "Type") return undefined;

  const bounds = node.opts?.type === "Range" ? node.opts : undefined;

  const range = compact<Range>({
    min: bounds === undefined ? undefined : bound(bounds.min),
    max: bounds === undefined ? undefined : bound(bounds.max),
    whole: node.name === "integer" ? true : undefined,
    nonZero: undefined,
    repeats: undefined,
    reserved: undefined,
    tag: undefined,
    // A browser drops a percentage where the grammar has `<length>`.
    percent: node.name === "length" ? false : undefined,
    anchor: undefined,
    anchorSize: undefined,
  });

  return Object.keys(range).length === 0 ? undefined : range;
};

const sameBounds = (a: Range | undefined, b: Range | undefined): boolean =>
  JSON.stringify({ ...a, percent: undefined }) === JSON.stringify({ ...b, percent: undefined });

// --- A grammar as sequences ------------------------------------------------------------------------

const slotOf = (context: Context, node: Node): Slot | undefined => {
  if (node.type === "Comma") return { kinds: [], words: [","] };

  if (node.type === "Token") return node.value === "/" ? { kinds: [], words: ["/"] } : undefined;

  const finite = expand(context, node);

  // A grammar that can be left out is no slot: the sequence is written with and without it.
  if (finite !== undefined) return finite.includes("") ? undefined : { kinds: [], words: finite };

  if (node.type !== "Type" || !isTerminal(node)) return undefined;

  return compact<Slot>({
    kinds: (terminals[node.name] ?? []).filter((kind) => !isMark(kind)),
    words: [],
    range: ranged.includes(node.name) ? rangeOf(node) : undefined,
  });
};

const chained = (a: ReadonlyArray<Sequence>, b: ReadonlyArray<Sequence>): ReadonlyArray<Sequence> =>
  a.flatMap((x) => b.map((y) => [...x, ...y]));

// Alternatives of one value each are one slot, where their numbers share their bounds. A slot
// of several lengths is no percentage where none of them is.
const oneSlot = (flat: ReadonlyArray<Sequence>): ReadonlyArray<Sequence> => {
  const slots = flat.flatMap((sequence) => sequence.slice(0, 1));
  const measured = slots.filter((slot) => slot.kinds.length > 0);
  const [first] = measured;
  const kinds = [...new Set(slots.flatMap((slot) => slot.kinds))];

  const single =
    flat.every((sequence) => sequence.length === 1) &&
    measured.every((slot) => sameBounds(slot.range, first?.range));

  if (!single) return flat;

  const lengths = measured.filter((slot) => slot.kinds.includes("length"));

  const percent =
    !kinds.includes("percentage") &&
    lengths.length > 0 &&
    lengths.every((slot) => slot.range?.percent === false)
      ? false
      : undefined;

  const range = compact<Range>({
    min: first?.range?.min,
    max: first?.range?.max,
    whole: first?.range?.whole,
    nonZero: undefined,
    repeats: undefined,
    reserved: undefined,
    tag: undefined,
    percent,
    anchor: undefined,
    anchorSize: undefined,
  });

  return [
    [
      compact<Slot>({
        kinds,
        words: [...new Set(slots.flatMap((slot) => slot.words))],
        range: Object.keys(range).length === 0 ? undefined : range,
      }),
    ],
  ];
};

const combinedSequences = (
  combinator: Group["combinator"],
  parts: ReadonlyArray<ReadonlyArray<Sequence>>,
): ReadonlyArray<Sequence> => {
  if (combinator === "|") return oneSlot(parts.flat());

  if (combinator === "||") {
    const ordered = (order: ReadonlyArray<ReadonlyArray<Sequence>>): ReadonlyArray<Sequence> =>
      order
        .reduce<ReadonlyArray<Sequence>>((sofar, part) => chained(sofar, [[], ...part]), [[]])
        .filter((sequence) => sequence.length > 0);

    const seen = new Set<string>();

    const every = orders(parts)
      .flatMap((order) => ordered(order))
      .filter((sequence) => {
        const text = JSON.stringify(sequence);

        if (seen.has(text)) return false;

        seen.add(text);

        return true;
      });

    return every.length > most ? ordered(parts) : every;
  }

  return parts.reduce<ReadonlyArray<Sequence>>((sofar, part) => chained(sofar, part), [[]]);
};

const groupSequences = (
  context: Context,
  node: Group,
  seen: ReadonlyArray<string>,
): ReadonlyArray<Sequence> | undefined => {
  const parts: Array<ReadonlyArray<Sequence>> = [];

  for (const term of node.terms) {
    const part = sequencesOf(context, term, seen);

    if (part === undefined) return undefined;

    parts.push(part);
  }

  const all = combinedSequences(node.combinator, parts);

  return all.some((sequence) => sequence.length > longest) ? undefined : all;
};

const repeatedSequences = (
  context: Context,
  node: Multiplier,
  seen: ReadonlyArray<string>,
): ReadonlyArray<Sequence> | undefined => {
  // A list of any length, and one joined by commas, is `Css.list`.
  if (node.max === 0 || node.max > 4 || node.comma) return undefined;

  const term = sequencesOf(context, node.term, seen);

  if (term === undefined) return undefined;

  const all: Array<Sequence> = [];
  let repeated: ReadonlyArray<Sequence> = [[]];

  for (let count = 0; count <= node.max; count += 1) {
    if (count >= node.min) all.push(...repeated);

    repeated = chained(repeated, term);

    if (repeated.length > most) return undefined;
  }

  return all;
};

// The sequences a grammar comes to, one slot a value: `undefined` where it has a function, a
// list inside it or more sequences than `most`.
const sequencesOf = (
  context: Context,
  node: Node,
  seen: ReadonlyArray<string> = [],
): ReadonlyArray<Sequence> | undefined => {
  const slot = slotOf(context, node);

  if (slot !== undefined) return [[slot]];

  const inner = referred(context, node, seen);

  if (inner !== undefined) return sequencesOf(context, inner.node, inner.seen);

  let all: ReadonlyArray<Sequence> | undefined;

  if (node.type === "Multiplier") all = repeatedSequences(context, node, seen);

  if (node.type === "Group") all = groupSequences(context, node, seen);

  return all === undefined || all.length > most ? undefined : all;
};

// --- Which properties are keys ---------------------------------------------------------------------

// A word of a physical name, and the flow-relative word in its place.
interface Spellings {
  readonly [word: string]: string;
}

const corners: Spellings = {
  "top-left": "start-start",
  "top-right": "start-end",
  "bottom-left": "end-start",
  "bottom-right": "end-end",
};

const sides: Spellings = {
  top: "block-start",
  bottom: "block-end",
  left: "inline-start",
  right: "inline-end",
  x: "inline",
  y: "block",
};

const sizes: Spellings = { width: "inline-size", height: "block-size" };

const respelled = (name: string, words: Spellings): string =>
  name
    .split("-")
    .map((word) => words[word] ?? word)
    .join("-");

/**
 * The flow-relative spellings a physical property could have: its side or its corner turned,
 * or its size. `border-top-width` has a side, and its `width` is no size of a box.
 */
const logicalOf = (name: string): ReadonlyArray<string> => {
  const cornered = Object.entries(corners).reduce(
    (text, [from, to]) => text.replace(from, to),
    name,
  );

  return [
    Object.hasOwn(sides, name) ? `inset-${sides[name] ?? ""}` : name,
    respelled(cornered, sides),
    respelled(name, sizes),
  ].filter((spelling) => spelling !== name);
};

interface Sorted {
  readonly kept: ReadonlyArray<Feature>;
  readonly out: ReadonlyArray<Out>;
}

// The members of each logical property group: the spellings of one property.
const groupsOf = (data: Data): ReadonlyMap<string, ReadonlyArray<string>> => {
  const groups = new Map<string, ReadonlyArray<string>>();

  for (const property of data.properties) {
    const group = property.logicalPropertyGroup;

    if (group !== undefined) groups.set(group, [...(groups.get(group) ?? []), property.name]);
  }

  return groups;
};

interface Part {
  readonly reason: string;
  readonly write: string;
}

// The longhands of a shorthand a look sets as one key, each with the sentence that says so.
const partsOf = (context: Context): ReadonlyMap<string, Part> => {
  const parts = new Map<string, Part>();

  for (const [name, one] of Object.entries(whole)) {
    const longhands = context.properties.get(name)?.longhands;

    if (longhands === undefined) throw new Error(`whole: ${name} is no shorthand`);

    for (const longhand of longhands) {
      if (one.keeps?.includes(longhand) !== true) {
        parts.set(longhand, {
          reason: `set by ${camel(name)}: ${one.reason}`,
          write: `write ${camel(name)}`,
        });
      }
    }
  }

  return parts;
};

// The other spelling of a property that has two, where this one is not the look's: the
// flow-relative one of a physical property. `overflow-x` is `overflow-inline` in a horizontal
// writing mode and `overflow-block` in a vertical one, as `width` is `inline-size`.
const twinOf = (
  groups: ReadonlyMap<string, ReadonlyArray<string>>,
  property: Feature,
): string | undefined => {
  const members = groups.get(property.logicalPropertyGroup ?? "") ?? [];

  return logicalOf(property.name).find((spelling) => members.includes(spelling));
};

const isShorthand = (property: Feature): boolean =>
  property.longhands !== undefined && !Object.hasOwn(whole, property.name);

// Why one property is no key, or `undefined` for a key or a shorthand.
const leftOut = (
  property: Feature,
  parts: ReadonlyMap<string, Part>,
  twin: string | undefined,
): Out | undefined => {
  const { name: css } = property;

  if (property.legacyAliasOf !== undefined) {
    return {
      css,
      why: "alias",
      reason: `a legacy name of ${property.legacyAliasOf}`,
      write: `write ${camel(property.legacyAliasOf)}`,
    };
  }

  if (Object.hasOwn(excluded, css)) {
    const reason = excluded[css] ?? "";
    // "set by verticalAlign" names the key to write.
    const by = /^set by ([A-Za-z]+)/.exec(reason)?.[1];

    return compact<Out>({
      css,
      why: "excluded",
      reason,
      write: by === undefined ? undefined : `write ${by}`,
    });
  }

  const part = parts.get(css);

  if (part !== undefined) return { css, why: "part", ...part };

  if (twin === undefined || isShorthand(property)) return undefined;

  return {
    css,
    why: "physical",
    reason: `a look has one spelling of each property: ${camel(twin)}`,
    write: `write ${camel(twin)}`,
  };
};

// A shorthand names the keys of its longhands: the look's spelling of each, and none a look
// does not set.
const shorthandOut = (
  property: Feature,
  keyed: ReadonlySet<string>,
  out: ReadonlyArray<Out>,
): Out => {
  const names = (property.longhands ?? []).flatMap((longhand) => {
    const twin = out.find((gone) => gone.css === longhand && gone.why === "physical")?.write;

    if (twin !== undefined) return [twin.replace(/^write /, "")];

    return keyed.has(longhand) ? [camel(longhand)] : [];
  });

  return compact<Out>({
    css: property.name,
    why: "shorthand",
    reason: "a shorthand: its longhands are the keys",
    write: names.length === 0 ? undefined : `write ${[...new Set(names)].join(", ")}`,
  });
};

// The legacy name more engines read than read the property it is a name of: `font-stretch` for
// `font-width`. A prefixed name is no key: the stylesheet writes it beside the property's own
// (`twinsOf`).
const adoptedOf = (data: Data, answers: Answers | undefined): ReadonlyMap<string, string> => {
  const adopted = new Map<string, string>();

  if (answers === undefined) return adopted;

  for (const alias of data.properties) {
    const target = alias.legacyAliasOf;

    if (
      target !== undefined &&
      !alias.name.startsWith("-") &&
      !adopted.has(target) &&
      answers.reads(alias.name).length > answers.reads(target).length
    ) {
      adopted.set(target, alias.name);
    }
  }

  return adopted;
};

// The prefixed name an engine reads that does not read the property's own: the stylesheet
// writes it before the property.
const twinsOf = (
  data: Data,
  answers: Answers | undefined,
  rows: ReadonlyArray<Row>,
): Readonly<Record<string, string>> => {
  const keyed = new Set(rows.map((row) => row.css));

  return Object.fromEntries(
    data.properties.flatMap((alias) => {
      const target = alias.legacyAliasOf ?? "";
      const own = answers?.reads(target) ?? [];

      return answers !== undefined &&
        keyed.has(target) &&
        alias.name.startsWith("-") &&
        answers.reads(alias.name).some((engine) => !own.includes(engine))
        ? [[target, alias.name]]
        : [];
    }),
  );
};

// Where one property stands: a key, a shorthand, or left out.
interface Place {
  readonly kept?: Feature;
  readonly out?: Out;
  readonly shorthand?: Feature;
}

const placed = (
  context: Context,
  answers: Answers | undefined,
  adopted: ReadonlyMap<string, string>,
  property: Feature,
  gone: Out | undefined,
): Place => {
  const target = context.properties.get(property.legacyAliasOf ?? "");
  const alias = adopted.get(property.name);

  if (target !== undefined && adopted.get(target.name) === property.name) {
    return { kept: { ...target, name: property.name, origin: target.name } };
  }

  if (gone !== undefined) return { out: gone };

  if (isShorthand(property)) return { shorthand: property };

  // A property the data names and gives no grammar: the engines say what it takes (`bareOf`).
  if (property.syntax === undefined) return {};

  if (alias !== undefined) {
    return {
      out: {
        css: property.name,
        why: "unread",
        reason: `more engines read ${alias}`,
        write: `write ${camel(alias)}`,
      },
    };
  }

  if (answers !== undefined && answers.reads(property.name).length === 0) {
    return { out: { css: property.name, why: "unread", reason: "no engine reads it" } };
  }

  return { kept: property };
};

const sorted = (data: Data, context: Context, answers: Answers | undefined): Sorted => {
  for (const name of Object.keys({ ...excluded, ...byHand, ...untyped, ...also })) {
    if (!context.properties.has(name)) {
      throw new Error(`scripts/by-hand.ts names ${name}, which the data lacks`);
    }
  }

  const groups = groupsOf(data);
  const parts = partsOf(context);
  const adopted = adoptedOf(data, answers);

  const places = data.properties.map((property) =>
    placed(context, answers, adopted, property, leftOut(property, parts, twinOf(groups, property))),
  );

  const candidates = new Set(places.flatMap((place) => (place.kept ? [place.kept.name] : [])));
  const out = places.flatMap((place) => (place.out ? [place.out] : []));
  const kept: Array<Feature> = [];
  const shorthands = places.flatMap((place) => (place.shorthand ? [place.shorthand] : []));

  // A property the engines read as a shorthand of other keys, whatever the data says of it:
  // `text-box` sets `text-box-trim` and `text-box-edge`, so the order of two rules would decide
  // between the three. A shorthand a look sets as one key is in `whole`, and its longhands are
  // no keys.
  for (const { kept: property } of places) {
    if (property === undefined) continue;

    const sets = (answers?.file.sets[property.name] ?? []).filter(
      (longhand) => longhand !== property.name && candidates.has(longhand),
    );

    // A shorthand a look sets as one key stays one where an engine expands it.
    if (sets.length > 0 && !Object.hasOwn(whole, property.name)) {
      shorthands.push({ ...property, longhands: sets });
    } else {
      kept.push(property);
    }
  }

  const keyed = new Set(kept.map((property) => property.name));

  return { kept, out: [...out, ...shorthands.map((one) => shorthandOut(one, keyed, out))] };
};

// --- Keys ------------------------------------------------------------------------------------------

const letters = "abcdefghijklmnopqrstuvwxyz".split("");

// The letters a new key could have, the likeliest first: the initials of the name's words.
const candidates = (name: string): ReadonlyArray<string> => {
  const words = name
    .replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    .split("-")
    .filter((word) => word !== "" && word !== "webkit");

  const [first = "", second = "", third = ""] = words;
  const last = words.at(-1) ?? "";

  const named = [
    `${first.slice(0, 1)}${second.slice(0, 1)}${third.slice(0, 1)}`,
    `${first.slice(0, 2)}${second.slice(0, 1)}`,
    `${first.slice(0, 1)}${second.slice(0, 2)}`,
    first.slice(0, 3),
    `${first.slice(0, 1)}${last.slice(0, 2)}`,
    `${first.slice(0, 1)}${second.slice(0, 1)}${last.slice(0, 1)}`,
  ].filter((candidate) => /^[a-z]{2,3}$/.test(candidate));

  return [...named, ...letters.flatMap((b) => letters.map((c) => `${first.slice(0, 1)}${b}${c}`))];
};

// The keys held so far, and the key of a name: its own for good, or the first one free.
interface Keys {
  readonly keys: Readonly<Record<string, string>>;
  readonly keyFor: (name: string) => string;
}

const keysFrom = (held: Readonly<Record<string, string>>): Keys => {
  const keys = { ...held };
  const taken = new Set(Object.values(keys));

  const keyFor = (name: string): string => {
    const own = keys[name];

    if (own !== undefined) return own;

    const key = candidates(name).find((candidate) => !taken.has(candidate));

    if (key === undefined) throw new Error(`no key is left for ${name}`);

    keys[name] = key;
    taken.add(key);

    return key;
  };

  return { keys, keyFor };
};

// --- What each key takes ---------------------------------------------------------------------------

interface Taken {
  readonly kinds: Set<Stands>;
  readonly words: Set<string>;
}

// What is read of one property's grammar, alternative by alternative.
interface Reading extends Taken {
  readonly css: string;
  /** The property whose grammar is read: the same, but for a legacy name the engines read. */
  readonly source: string;
  readonly hand: ByHand | undefined;
  readonly gap: Readonly<Record<string, string>>;
  readonly ranges: Array<Range | undefined>;
  readonly measured: Set<string>;
  readonly seqs: Array<Sequence>;
  readonly covered: Set<string>;
  readonly missed: Set<string>;
  readonly problems: Array<string>;
  many: Many | undefined;
}

// An alternative that is keywords, or one value type a kind stands for.
const takeSingle = (context: Context, reading: Reading, node: Node, into: Taken): boolean => {
  const finite = expand(context, node);

  if (finite !== undefined) {
    for (const word of finite) if (word !== "") into.words.add(word);

    return true;
  }

  if (node.type !== "Type" || !isTerminal(node)) return false;

  for (const kind of terminals[node.name] ?? []) into.kinds.add(kind);

  if (ranged.includes(node.name)) {
    reading.ranges.push(rangeOf(node));
    reading.measured.add(node.name);
  }

  return true;
};

const isStands = (kind: string): kind is Stands =>
  Object.values(terminals).some((kinds) => kinds.some((known) => known === kind));

// Sequences of one slot are values, and the longer ones sequences.
const takeSequences = (
  reading: Reading,
  sequences: ReadonlyArray<Sequence>,
  into: Taken,
  longer: Array<Sequence>,
): void => {
  for (const sequence of sequences) {
    const [only] = sequence;

    if (sequence.length > 1) longer.push(sequence);

    if (sequence.length !== 1 || only === undefined) continue;

    for (const kind of only.kinds) if (isStands(kind)) into.kinds.add(kind);

    for (const word of only.words) into.words.add(word);

    if (only.kinds.some((kind) => kind === "length" || kind === "number")) {
      reading.ranges.push(only.range);
    }
  }
};

// An alternative that is a list: each of its values is a single value or a sequence.
const takeMany = (context: Context, reading: Reading, node: Multiplier): boolean => {
  const each: Taken = { kinds: new Set(), words: new Set() };
  const longer: Array<Sequence> = [];

  for (const item of alternatives(context, node.term)) {
    if (takeSingle(context, reading, item, each)) continue;

    const sequences = sequencesOf(context, item);

    if (sequences === undefined) return false;

    takeSequences(reading, sequences, each, longer);
  }

  reading.many = compact<Many>({
    sep: node.comma ? "," : " ",
    min: Math.max(node.min, 1),
    max: node.max === 0 ? undefined : node.max,
    kinds: [...each.kinds].filter((kind) => !isMark(kind)),
    words: [...each.words],
    range: undefined,
    seqs: longer.length === 0 ? undefined : longer,
  });

  // One value of a list is the list of one.
  if (node.min <= 1) {
    for (const kind of each.kinds) reading.kinds.add(kind);

    for (const word of each.words) reading.words.add(word);

    reading.seqs.push(...longer);
  }

  return true;
};

// `[ a b ]+#` is rows of a list: the values in a row are the list a look writes.
const flattened = (node: Node): Node =>
  node.type === "Multiplier" &&
  node.comma &&
  node.term.type === "Multiplier" &&
  node.term.max === 0 &&
  !node.term.comma
    ? node.term
    : node;

const isList = (node: Node): node is Multiplier =>
  node.type === "Multiplier" && (node.max === 0 || node.comma);

const takeAlternative = (context: Context, reading: Reading, written: Node): void => {
  const printed = definitionSyntax.generate(written);
  const node = flattened(written);

  if (reading.hand?.covers.includes(printed) === true) {
    reading.covered.add(printed);

    return;
  }

  if (Object.hasOwn(reading.gap, printed)) {
    reading.missed.add(printed);

    return;
  }

  if (takeSingle(context, reading, node, reading)) return;

  if (isList(node) && reading.many === undefined && takeMany(context, reading, node)) return;

  const sequences = isList(node) ? undefined : sequencesOf(context, node);

  if (sequences === undefined) reading.problems.push(`${reading.css}: ${printed}`);
  else takeSequences(reading, sequences, reading, reading.seqs);
};

// A key that reads a side of an anchor: an inset of either axis. A side is flow-relative, and
// one side is read on either axis.
const isInset = (css: string): boolean => css.includes("inline") || css.includes("block");

// One range for a key: the one every number and length of its grammar shares, and what is
// given by hand over it. A length is no percentage where the grammar has `<length>` and no
// percentage; the engines say the same of every key, and the generator takes their word
// (`measured`).
const rangeFor = (reading: Reading, kinds: ReadonlySet<Stands>): Range | undefined => {
  const more = also[reading.source];
  const [first, ...others] = reading.ranges;

  const shared =
    reading.ranges.length > 0 && others.every((other) => sameBounds(other, first))
      ? first
      : undefined;

  const lengthOnly =
    reading.measured.has("length") &&
    !reading.measured.has("length-percentage") &&
    !reading.measured.has("percentage");

  const read = compact<Range>({
    min: shared?.min,
    max: shared?.max,
    whole: shared?.whole,
    nonZero: undefined,
    repeats: undefined,
    reserved: undefined,
    tag: undefined,
    percent: lengthOnly && reading.hand === undefined ? false : undefined,
    anchor: kinds.has("~anchor") && isInset(reading.css) ? true : undefined,
    anchorSize: kinds.has("~anchorSize") ? true : undefined,
  });

  const range = { ...read, ...reading.hand?.range, ...more?.range };

  return Object.keys(range).length === 0 ? undefined : range;
};

const readingOf = (context: Context, property: Feature): Reading => {
  const { name: css, syntax } = property;
  const source = property.origin ?? css;

  if (syntax === undefined) {
    throw new Error(`${css} has no grammar: exclude it in scripts/by-hand.ts`);
  }

  const hand = byHand[source];

  const reading: Reading = {
    css,
    source,
    hand,
    gap: untyped[source] ?? {},
    kinds: new Set(hand?.kinds),
    words: new Set(hand?.words),
    ranges: [],
    measured: new Set(),
    seqs: [],
    covered: new Set(),
    missed: new Set(),
    problems: [],
    many: undefined,
  };

  for (const alternative of alternatives(context, parse(context, syntax))) {
    takeAlternative(context, reading, alternative);
  }

  // A list typed by hand: of the kinds its entry names.
  if (hand?.listed !== undefined && reading.many === undefined) {
    reading.many = {
      sep: hand.listed,
      min: 1,
      kinds: hand.kinds.filter((kind) => !isMark(kind)),
      words: [...(hand.words ?? [])],
    };
  }

  for (const cover of hand?.covers ?? []) {
    if (!reading.covered.has(cover)) {
      reading.problems.push(`${css}: by-hand covers ${cover}, which the data lacks`);
    }
  }

  for (const miss of Object.keys(reading.gap)) {
    if (!reading.missed.has(miss)) {
      reading.problems.push(`${css}: untyped names ${miss}, which the data lacks`);
    }
  }

  return reading;
};

// The kinds discovery adds to a key: the ones written as text, which need no constructor.
const textKinds = ["color", "length", "percentage", "number", "time", "angle", "resolution"];

const isTextKind = (kind: string): kind is Extract<Stands, Kind> => textKinds.includes(kind);

const rowOf = (reading: Reading, key: string, found: Discovered = {}): Row => {
  const more = also[reading.source];

  const kinds = new Set<Stands>([
    ...reading.kinds,
    ...(more?.kinds ?? []),
    ...(found.kinds ?? []).filter((kind) => isTextKind(kind)),
  ]);

  const words = [...reading.words, ...(more?.words ?? []), ...(found.words ?? [])];
  const seqs = [...reading.seqs, ...(more?.seqs ?? [])];

  return compact<Row>({
    name: camel(reading.css),
    css: reading.css,
    key,
    kinds: [...kinds].filter((kind) => !isMark(kind)),
    words: [...new Set(words)].filter((word) => !wide.includes(word)),
    frames: kinds.has("~frames"),
    range: rangeFor(reading, kinds),
    many: reading.many,
    seqs: seqs.length === 0 ? undefined : seqs,
    byHand: [...reading.covered],
    untyped: [...reading.missed],
    lacks: reading.hand?.lacks,
    engines: undefined,
    some: undefined,
    kindsBy: undefined,
    seqsBy: undefined,
    unread: undefined,
    prefixed: undefined,
  });
};

// --- Properties the data gives no grammar ----------------------------------------------------------

const vendor = /^-[a-z]+-/;

interface Bare {
  readonly rows: ReadonlyArray<Row>;
  readonly out: ReadonlyArray<Out>;
}

// The property that sets another in some engine: the shorthand of it that sets the fewest, so
// that the key a refusal names is `maskPosition` for `mask-position-x` and not `mask`, which a
// look refuses as a shorthand of many properties.
const setterOf = (answers: Answers, name: string): string | undefined =>
  Object.entries(answers.file.sets)
    .filter(
      ([setter, longhands]) =>
        setter !== "all" && setter !== name && !vendor.test(setter) && longhands.includes(name),
    )
    .sort(([, a], [, b]) => a.length - b.length)[0]?.[0];

// Why a property the engines alone give is no key: an `Out` with the reason, `"another name"`
// for one that needs none (the prefixed spelling of a property, an alias or a shorthand, whose
// own name or longhands are the keys), or `undefined` for a key.
const bareOut = (
  context: Context,
  answers: Answers,
  css: string,
  engines: number,
): Out | "another name" | undefined => {
  const { file } = answers;
  const base = css.replace(vendor, "");
  const setter = setterOf(answers, css);
  const reason = excludedBeyond[css];

  if (engines === 0) return { css, why: "unread", reason: "no engine reads it" };

  // An engine that reads the name as its own prefixed one (`-moz-box-orient`) reads the same
  // property; any other name it sets is the key.
  if ((file.sets[css] ?? []).some((set) => set.replace(vendor, "") !== base)) return "another name";

  if (setter !== undefined) {
    return {
      css,
      why: "sets",
      reason: `set by ${camel(setter)}`,
      write: `write ${camel(setter)}`,
    };
  }

  if (reason !== undefined) return { css, why: "excluded", reason };

  if (base === css) return undefined;

  if (context.properties.has(base) || Object.hasOwn(file.beyond, base)) return "another name";

  return engines < 2 || Object.hasOwn(added, camel(base))
    ? { css, why: "vendor", reason: "one engine's own, under its prefix" }
    : undefined;
};

// The row of a key the engines alone give, or `undefined` where discovery found no value of it.
const bareRow = (answers: Answers, css: string): Row | undefined => {
  const base = css.replace(vendor, "");
  const found = answers.found(css);
  const words = (found.words ?? []).filter((word) => !wide.includes(word));

  // Discovery tries the kinds written as text; a kind made by a constructor is given by hand.
  const kinds = [
    ...(found.kinds ?? []).filter((kind) => isTextKind(kind)),
    ...(kindsBeyond.get(css) ?? []),
  ];

  if (words.length === 0 && kinds.length === 0) return undefined;

  return compact<Row>({
    name: camel(base),
    css: base === css ? css : "",
    key: "",
    kinds,
    words,
    frames: false,
    range: undefined,
    many: undefined,
    seqs: undefined,
    byHand: [],
    untyped: [],
    lacks: undefined,
    engines: undefined,
    some: undefined,
    kindsBy: undefined,
    seqsBy: undefined,
    unread: undefined,
    prefixed: base === css ? undefined : css,
  });
};

/**
 * The keys the engines alone give: a property an engine lists that the data lacks, or names
 * with no grammar. It is a key where every engine that reads it keeps it as itself (no alias and
 * no shorthand), no other property sets it, and discovery found a value it takes. A prefixed
 * one is a key where two engines or more read it and none reads the name without the prefix;
 * its key is that name, and the stylesheet writes the prefixed one.
 */
const bareOf = (data: Data, context: Context, answers: Answers | undefined): Bare => {
  if (answers === undefined) return { rows: [], out: [] };

  const { file } = answers;

  const names = [
    ...data.properties
      .filter(
        (property) =>
          property.syntax === undefined &&
          property.legacyAliasOf === undefined &&
          property.longhands === undefined &&
          !Object.hasOwn(excluded, property.name),
      )
      .map((property) => property.name),
    ...Object.keys(file.beyond),
  ];

  const rows: Array<Row> = [];
  const out: Array<Out> = [];

  for (const css of new Set(names)) {
    const engines = Object.hasOwn(file.beyond, css)
      ? (file.beyond[css] ?? "").split(" ").filter((engine) => engine !== "")
      : answers.reads(css);

    const gone = bareOut(context, answers, css, engines.length);
    const row = gone === undefined ? bareRow(answers, css) : undefined;

    if (gone !== undefined && gone !== "another name") out.push(gone);

    if (row !== undefined) rows.push(row);
  }

  return { rows, out };
};

// The engines that read something, as a sentence has them, where not every one does.
const partly = (engines: ReadonlyArray<Engine>): string | undefined =>
  engines.length === engineNames.length ? undefined : titled(engines);

// The engines that read a kind, a sequence and a list of a key, where fewer read it than read
// the key: what the build's `engines` holds a value to, as it holds a keyword of `some`.
const fewerOf = (
  row: Row,
  answers: Answers,
  gone: ReadonlyArray<string>,
  seqs: ReadonlyArray<Sequence>,
) => {
  const key = partly(answers.yes(`p|${row.name}`));

  const fewer = (id: string): string | undefined => {
    const engines = partly(answers.yes(id));

    return engines === undefined || engines === "" || engines === key ? undefined : engines;
  };

  const kindsBy = Object.fromEntries(
    row.kinds.flatMap((kind) => {
      const engines = gone.includes(kind) ? undefined : fewer(`k|${row.name}|${kind}`);

      return engines === undefined ? [] : [[kind, engines]];
    }),
  );

  const seqsBy = Object.fromEntries(
    seqs.flatMap((sequence, index) => {
      const engines = fewer(sequenceId(row, sequence));

      return engines === undefined ? [] : [[String(index), engines]];
    }),
  );

  return { kindsBy, seqsBy, listedBy: fewer(`m|${row.name}`) };
};

// The list of a key, less the kinds and the keywords no engine reads in it, with the engines
// that read a list where fewer do than read the key.
const listOf = (
  many: Many,
  gone: ReadonlyArray<string>,
  unread: ReadonlyArray<string>,
  engines: string | undefined,
): Many => {
  const kept: Many = {
    ...many,
    kinds: many.kinds.filter((kind) => !gone.includes(kind)),
    words: many.words.filter((word) => !unread.includes(word)),
  };

  return engines === undefined ? kept : { ...kept, engines };
};

const physicalByKey: ReadonlyMap<string, Readonly<Record<string, string>>> = new Map(
  Object.entries(physicalWords),
);

// The physical keywords a row drops, and its `physical`: none where it drops none.
const physicalOf = (
  row: Row,
  words: ReadonlyArray<string>,
  answers: Answers,
): {
  readonly flat: ReadonlyArray<string>;
  readonly physical?: Readonly<Record<string, string>>;
} => {
  const found = flowsOf(row, words, answers);
  const flat = Object.keys(found);

  return flat.length === 0 ? { flat } : { flat, physical: found };
};

// A keyword spelt with a word of `physicalWords`, with the keyword of the key spelt with the
// flow-relative words, where the key takes it and every engine that reads the first reads it.
const flowsOf = (
  row: Row,
  words: ReadonlyArray<string>,
  answers: Answers,
): Readonly<Record<string, string>> => {
  const sides = physicalByKey.get(row.name) ?? {};

  return Object.fromEntries(
    words.flatMap((word) => {
      const parts = word.split(" ");

      if (!parts.some((part) => Object.hasOwn(sides, part))) return [];

      const flow = parts.map((part) => sides[part] ?? part).join(" ");
      const by = answers.yes(`w|${row.name}|${flow}`);

      return words.includes(flow) &&
        answers.yes(`w|${row.name}|${word}`).every((engine) => by.includes(engine))
        ? [[word, flow]]
        : [];
    }),
  );
};

// A sequence with a physical word, of a key whose physical keywords `flat` are dropped: a
// physical spelling of a keyword the key takes whole.
const isPhysical = (row: Row, flat: ReadonlyArray<string>, sequence: Sequence): boolean => {
  const sides = physicalByKey.get(row.name) ?? {};

  return (
    flat.length > 0 &&
    sequence.some((slot) =>
      slot.words.some((word) => word.split(" ").some((part) => Object.hasOwn(sides, part))),
    )
  );
};

// A row as the engines read it: less the keywords, the kinds, the sequences and the list none of
// them keeps, and less the physical keywords where the flow-relative one is read.
const engined = (row: Row, answers: Answers): Row => {
  const reading = answers.yes(`p|${row.name}`).length;

  // A key an engine expands into other keys takes what every engine that reads it does: what
  // one engine alone reads there belongs to the longhands.
  const strict = whole[row.css]?.every === true;

  const read = (id: string): boolean =>
    strict ? answers.yes(id).length >= reading : answers.yes(id).length > 0;

  const unread = row.words.filter((word) => !read(`w|${row.name}|${word}`));
  const gone = row.kinds.filter((kind) => !read(`k|${row.name}|${kind}`));

  const { flat, physical } = physicalOf(
    row,
    row.words.filter((word) => !unread.includes(word)),
    answers,
  );

  const seqs = (row.seqs ?? []).filter(
    (sequence) => read(sequenceId(row, sequence)) && !isPhysical(row, flat, sequence),
  );

  const some = Object.fromEntries(
    row.words.flatMap((word) => {
      if ([...unread, ...flat].includes(word)) return [];

      const engines = partly(answers.yes(`w|${row.name}|${word}`));

      return engines === undefined || engines === "" ? [] : [[word, engines]];
    }),
  );

  const { kindsBy, seqsBy, listedBy } = fewerOf(row, answers, gone, seqs);

  const many =
    row.many === undefined || !read(`m|${row.name}`)
      ? undefined
      : listOf(row.many, gone, [...unread, ...flat], listedBy);

  const measured = (kind: string): boolean =>
    [...row.kinds, ...(row.many?.kinds ?? [])].includes(kind) && !gone.includes(kind);

  // No engine reads a value below 0 of any kind of number the key takes, where the data gives
  // the key no least number: 0 is the least. A key the engines read some kinds below 0 of and
  // not others has no one least number, and is given one by hand or left as the data has it.
  const kindsBelow = ["length", "number", "percentage", "time"].filter((kind) => measured(kind));
  const below = kindsBelow.filter((kind) => read(`n|${row.name}|${kind}`));

  // The engines that read the least number of the data's range, where fewer read it than read
  // the key: `hyphenate-limit-chars: 0` is dropped by Chromium, which reads 1.
  const leastBy = leastOf(row).reduce<ReadonlyArray<Engine>>(
    (engines, [kind]) =>
      engines.filter((engine) => answers.yes(leastId(row, kind)).includes(engine)),
    answers.yes(`p|${row.name}`),
  );

  const min = row.range?.min ?? (kindsBelow.length > 0 && below.length === 0 ? 0 : undefined);

  // Where no engine reads the least number, the kind is read by none: no key has one yet.
  const fewer =
    min !== undefined && leastBy.length > 0 && leastBy.length < answers.yes(`p|${row.name}`).length
      ? titled(leastBy)
      : undefined;

  const range = compact<Range>({
    ...row.range,
    leastBy: fewer,
    min,
    // No engine reads a percentage where the key takes a length.
    percent:
      row.range?.percent ??
      (measured("length") && !measured("percentage") && !read(`c|${row.name}`) ? false : undefined),
    // The data gives `anchor-size()` to every size: an engine says which keys read it.
    anchorSize: row.range?.anchorSize === true && read(`z|${row.name}`) ? true : undefined,
  });

  return compact<Row>({
    ...row,
    kinds: row.kinds.filter((kind) => !gone.includes(kind)),
    words: row.words.filter((word) => !unread.includes(word) && !flat.includes(word)),
    range: Object.keys(range).length === 0 ? undefined : range,
    // A slot of a sequence with the key's least number is held as the key is.
    seqs:
      seqs.length === 0
        ? undefined
        : seqs.map((sequence) =>
            sequence.map((slot) =>
              fewer !== undefined && slot.range?.min === row.range?.min
                ? { ...slot, range: { ...slot.range, leastBy: fewer } }
                : slot,
            ),
          ),
    many,
    engines: partly(answers.yes(`p|${row.name}`)),
    some: Object.keys(some).length === 0 ? undefined : some,
    kindsBy: Object.keys(kindsBy).length === 0 ? undefined : kindsBy,
    seqsBy: Object.keys(seqsBy).length === 0 ? undefined : seqsBy,
    // What a strict key leaves to its longhands is read by an engine: it is not called unread.
    unread: unread.length === 0 || strict ? undefined : unread,
    physical,
  });
};

/**
 * The table from the engines' answers, or from none: the table as the data alone gives it.
 */
export const generateFrom = (given: Answers | undefined): Generated => {
  const data = load();
  const context = contextOf(data);
  const { kept, out: gone } = sorted(data, context, given);
  const bare = bareOf(data, context, given);
  const out = [...gone, ...bare.out];

  // SAFETY: the committed keys, a record of names and letters.
  const held = JSON.parse(readFileSync(keyFile, "utf8")) as Readonly<Record<string, string>>;
  const { keys, keyFor } = keysFrom(held);
  const readings = kept.map((property) => readingOf(context, property));
  const problems = readings.flatMap((reading) => reading.problems);

  if (problems.length > 0) {
    throw new Error(
      `${problems.length} parts of a grammar are typed nowhere, or named by hand and gone. Each is covered or named as untyped in scripts/by-hand.ts:\n${problems.join("\n")}`,
    );
  }

  const draft = [
    ...readings.map((reading) => rowOf(reading, "", given?.found(reading.css))),
    ...bare.rows,
    ...Object.entries(added).map(([name, spec]) =>
      compact<Row>({
        name,
        css: "",
        key: "",
        kinds: spec.kinds,
        words: spec.words,
        frames: false,
        range: spec.range,
        many: undefined,
        seqs: undefined,
        byHand: [],
        untyped: [],
        lacks: undefined,
        engines: undefined,
        some: undefined,
        kindsBy: undefined,
        seqsBy: undefined,
        unread: undefined,
        prefixed: undefined,
      }),
    ),
  ];

  const rows = draft
    .map((row) => (given === undefined ? row : engined(row, given)))
    .map((row) => ({ ...row, key: keyFor(row.name) }));

  const twins = twinsOf(data, given, rows);

  const alone = Object.fromEntries(
    rows.flatMap((row) =>
      row.prefixed === undefined
        ? []
        : [[row.name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`), row.prefixed]],
    ),
  );

  return { rows, out, text: print(rows, out, twins, alone, given), keys, draft, twins, alone };
};

/** The table from the committed answers of the engines. */
export const generate = (): Generated => generateFrom(answersOf());

// --- The file --------------------------------------------------------------------------------------

const quote = (word: string): string => JSON.stringify(word);

const union = (members: ReadonlyArray<string>): string =>
  members.length === 0 ? "never" : [...new Set(members)].join(" | ");

// Factor only heads with exactly the same set of tails. Each template literal
// expands to an existing subset of the grammar, including the permitted word order.
const keywords = (words: readonly string[]): readonly string[] => {
  const plain = words.map(quote);

  if (words.length < 8 || !words.every((word) => /^[\w -]+$/.test(word))) return plain;
  const singles: string[] = [];
  const tails = new Map<string, string[]>();

  for (const word of words) {
    const index = word.indexOf(" ");

    if (index < 0) {
      singles.push(quote(word));
      continue;
    }

    const head = word.slice(0, index);
    tails.set(head, [...(tails.get(head) ?? []), word.slice(index + 1)]);
  }

  const groups = new Map<string, { heads: string[]; rest: string[] }>();

  for (const [head, rest] of tails) {
    const key = rest.sort().join("|");
    const group = groups.get(key) ?? { heads: [], rest };
    group.heads.push(head);
    groups.set(key, group);
  }

  const packed = [...singles];

  for (const { heads, rest } of groups.values()) {
    const literal = heads.length === 1 ? heads[0] : "${" + union(heads.map(quote)) + "}";
    const suffix = rest.length === 1 ? rest[0] : "${" + union(keywords(rest)) + "}";
    packed.push("`" + literal + " " + suffix + "`");
  }

  return union(packed).length < union(plain).length ? packed : plain;
};

// `In["length" | "number"]`, and no union of the two: the text forms of one kind are among
// those of another, which a union written out says twice.
const taking = (slot: Slot): ReadonlyArray<string> => [
  ...(slot.kinds.length === 0 ? [] : [`In[${slot.kinds.map(quote).join(" | ")}]`]),
  // The one text form of tracks: a share, which the run reads as it reads a length.
  ...(slot.kinds.includes("tracks") ? ["Fr"] : []),
  ...keywords(slot.words),
];

const sequences = (all: ReadonlyArray<Sequence> | undefined): ReadonlyArray<string> =>
  (all ?? []).map(
    (sequence) =>
      `Seq<readonly [${sequence.map((slot) => union(taking(slot))).join(", ")}], string>`,
  );

const specOf = (row: Row): string => {
  const fields = [
    `key: ${quote(row.key)}`,
    `kinds: ${JSON.stringify(row.kinds)}`,
    `words: ${JSON.stringify(row.words)}`,
    `frames: ${String(row.frames)}`,
    ...(row.range === undefined ? [] : [`range: ${JSON.stringify(row.range)}`]),
    ...(row.many === undefined ? [] : [`many: ${JSON.stringify(row.many)}`]),
    ...(row.seqs === undefined ? [] : [`seqs: ${JSON.stringify(row.seqs)}`]),
    ...(row.unread === undefined ? [] : [`unread: ${JSON.stringify(row.unread)}`]),
    ...(row.physical === undefined ? [] : [`physical: ${JSON.stringify(row.physical)}`]),
    ...(row.engines === undefined ? [] : [`engines: ${JSON.stringify(row.engines)}`]),
    ...(row.some === undefined ? [] : [`some: ${JSON.stringify(row.some)}`]),
    ...(row.kindsBy === undefined ? [] : [`kindsBy: ${JSON.stringify(row.kindsBy)}`]),
    ...(row.seqsBy === undefined ? [] : [`seqsBy: ${JSON.stringify(row.seqsBy)}`]),
  ];

  return `  ${row.name}: { ${fields.join(", ")} },`;
};

// The constructors of the composed values a key takes: of each kind with no text form, of a
// list and of a sequence.
const madeBy = (row: Row): ReadonlyArray<string> => {
  const kinds = [...row.kinds, ...(row.many?.kinds ?? [])];

  return [
    ...new Set([
      ...kinds.flatMap((kind) => [makers[kind] ?? ""]),
      ...(row.frames ? ["Motion.keyframes"] : []),
      ...(row.many === undefined ? [] : ["Css.list"]),
      ...(row.seqs === undefined && row.many?.seqs === undefined ? [] : ["Css.seq"]),
    ]),
  ].filter((maker) => maker !== "");
};

const and = (names: ReadonlyArray<string>): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;

const written = (row: Row): ReadonlyArray<string> => {
  const by = madeBy(row);

  return by.length === 0 ? [] : [`Its composed values are made by ${and(by)}.`];
};

// The end of a type error on a key: the constructors to reach for.
const physicalTypeOf = (row: Row): ReadonlyArray<string> =>
  row.physical === undefined
    ? []
    : [
        `  readonly ${row.name}: { ${Object.entries(row.physical)
          .map(([word, flow]) => `readonly ${quote(word)}: ${quote(flow)}`)
          .join("; ")} };`,
      ];

const hintOf = (row: Row): ReadonlyArray<string> => {
  const by = madeBy(row);

  if (by.length === 0) return [];

  const text =
    by.length === 1
      ? `: ${by.join("")} makes a value it takes`
      : `: ${and(by)} make the values it takes`;

  return [`  readonly ${row.name}: ${quote(text)};`];
};

// The keywords, kinds, sequences and list some engines read, by the engines that do:
// "Chromium alone reads `a`, `b`".
const someOf = (row: Row): ReadonlyArray<string> => {
  const byEngines = new Map<string, Array<string>>();

  for (const [word, engines] of Object.entries(row.some ?? {})) {
    // A keyword read by the engines that read the property is said by the sentence before.
    if (engines === row.engines) continue;

    byEngines.set(engines, [...(byEngines.get(engines) ?? []), `\`${word}\``]);
  }

  // A kind, a sequence and a list are held as a keyword is.
  for (const [kind, engines] of Object.entries(row.kindsBy ?? {})) {
    byEngines.set(engines, [...(byEngines.get(engines) ?? []), `the kind \`${kind}\``]);
  }

  for (const [index, engines] of Object.entries(row.seqsBy ?? {})) {
    const sequence = row.seqs?.[Number(index)] ?? [];

    byEngines.set(engines, [
      ...(byEngines.get(engines) ?? []),
      `the sequence ${sequence.map((slot) => `[${[...slot.kinds, ...slot.words].join(" | ")}]`).join(" ")}`,
    ]);
  }

  if (row.many?.engines !== undefined) {
    byEngines.set(row.many.engines, [...(byEngines.get(row.many.engines) ?? []), "a list"]);
  }

  return [...byEngines].map(
    ([engines, words]) =>
      `${engines} alone read${engines.includes(" ") ? "" : "s"} ${words.join(", ")}.`,
  );
};

// What a key's documentation says: the engines that read it where not every one does, and the
// constructor of each composed value it takes.
const commentOf = (row: Row): string => {
  const lines = [
    ...(row.prefixed === undefined ? [] : [`Written \`${row.prefixed}\`.`]),
    ...(row.engines === undefined
      ? []
      : [`${row.engines} alone read${row.engines.includes(" ") ? "" : "s"} the property.`]),
    ...someOf(row),
    ...written(row),
  ];

  return lines.length === 0 ? "" : `  /** ${lines.join(" ")} */\n`;
};

const valueOf = (row: Row): string => {
  const { many } = row;

  const singles = [
    ...taking(row),
    ...(row.frames ? ["Frames<string>"] : []),
    ...sequences(row.seqs),
  ];

  // Keyframes are a value of a list as they are of the key: two animations of one element.
  const items =
    many === undefined
      ? []
      : [...taking(many), ...(row.frames ? ["Frames<string>"] : []), ...sequences(many.seqs)];

  // A list of the values the key takes one of is written once: `Listed<value>`.
  const listed = many !== undefined && items.every((item) => singles.includes(item));

  const own = [
    ...(listed ? [`Listed<${union(items)}>`] : []),
    ...singles.filter((single) => !(listed && items.includes(single))),
    ...(many === undefined || listed ? [] : [`List<${union(items)}, string>`]),
    "Wide",
  ];

  return `${commentOf(row)}  readonly ${row.name}: ${union(own)};`;
};

const kindsOf = (row: Row): string => {
  const all = [
    ...row.kinds,
    ...(row.many === undefined ? [] : ["list"]),
    ...(row.seqs === undefined && row.many?.seqs === undefined ? [] : ["seq"]),
  ];

  return `  readonly ${row.name}: ${union(all.map(quote))};`;
};

const rangesOf = (row: Row): ReadonlyArray<string> => {
  if (row.range === undefined) return [];

  const fields = Object.entries(row.range).map(
    ([name, held]) => `readonly ${name}: ${JSON.stringify(held)}`,
  );

  return [`  readonly ${row.name}: { ${fields.join("; ")} };`];
};

const print = (
  rows: ReadonlyArray<Row>,
  out: ReadonlyArray<Out>,
  twins: Readonly<Record<string, string>>,
  alone: Readonly<Record<string, string>>,
  answers: Answers | undefined,
): string => {
  const keyed = new Set(rows.map((row) => row.name));

  const applied = (answers?.pseudos ?? []).flatMap((pseudo) => {
    const only = rows.flatMap((row) => (answers?.applies(pseudo, row.name) ? [row.name] : []));
    const except = rows.flatMap((row) => (only.includes(row.name) ? [] : [row.name]));

    if (except.length === 0) return [];

    return only.length <= except.length
      ? [{ pseudo, field: "only", names: only }]
      : [{ pseudo, field: "except", names: except }];
  });

  // Pseudo-elements the engines apply the same keys to share one type: a scrollbar's six parts,
  // a scroller's four buttons and a view transition's five pseudo-elements.
  const shared = [
    ...new Map(applied.map((one) => [`${one.field}:${one.names.join(",")}`, one])).values(),
  ];

  const sharedOf = (one: (typeof applied)[number]): string =>
    `Applies${shared.findIndex((each) => each.field === one.field && each.names.join(",") === one.names.join(","))}`;

  const unread = out.flatMap((gone) => {
    const name = camel(gone.css);

    return gone.why === "unread" && gone.write === undefined && !keyed.has(name) ? [name] : [];
  });

  // A name that is a key of a look, a group among them, has no sentence.
  const moved = out.flatMap((gone) =>
    gone.write === undefined || keyed.has(camel(gone.css)) || grouped.includes(camel(gone.css))
      ? []
      : [`  ${quote(camel(gone.css))}: ${quote(gone.write)},`],
  );

  return `// Generated by scripts/properties.ts from @webref/css and scripts/by-hand.ts. Do not edit: run
// \`node scripts/properties.ts\`. test/properties.test.ts fails when this file is stale.
//
/* oxlint-disable anti-slop/no-shape-in-symbol-names -- the names are CSS's own: \`shape-outside\` is the key \`shapeOutside\` */
//
// Every longhand a look sets: its key (the letters its class tokens start with), the kinds of
// value and the keywords it takes, the range of its numbers, and the lists and the sequences it
// takes. The types are written out beside the table, one member a key, so a look's field is one
// lookup.

import type { Fr, Frames, In, List, Seq } from "../Css.ts";
import type { Spec } from "./table.ts";

/** The keywords every property takes. */
export type Wide = ${union(wide.map(quote))};

// One of a key's values, or a list of them.
type Listed<I> = I | List<I, string>;

/** The value each longhand takes. */
export interface Props {
${rows.map(valueOf).join("\n")}
}

/** The kinds of value each longhand takes. */
export interface Kinds {
${rows.map(kindsOf).join("\n")}
}

/** The range of the numbers a longhand reads, for the longhands that have one. */
export interface Ranges {
${rows.flatMap(rangesOf).join("\n")}
}

/** The constructors of the composed values a longhand takes, as the end of a sentence. */
export interface Hints {
${rows.flatMap(hintOf).join("\n")}
}

/** The physical keywords a longhand refuses, each with the flow-relative one to write. */
export interface Physical {
${rows.flatMap(physicalTypeOf).join("\n")}
}

/** The keywords a specification gives a longhand that no engine reads. */
export interface UnreadWords {
${rows.flatMap((row) => (row.unread === undefined ? [] : [`  readonly ${row.name}: ${union(keywords(row.unread))};`])).join("\n")}
}

export const longhands: Readonly<Record<keyof Props, Spec>> = {
${rows.map(specOf).join("\n")}
};

/** A physical, a legacy or a shorthand name of a property, with what a look writes in its place. */
export const renamed = {
${moved.join("\n")}
} as const;

/** The engines that were asked what they read: scripts/engines.json. */
export const engines = ${quote(answers?.versions ?? "")};

/** A prefixed name by the property's own. */
export interface Twins {
  readonly [property: string]: string;
}

/**
 * The prefixed name an engine reads where it does not read the property's own. The stylesheet
 * writes it before the property.
 */
export const twins: Twins = ${JSON.stringify(twins)};

/**
 * The prefixed name a property is written under, where no engine reads it under another: the
 * key is the name less its prefix.
 */
export const alone: Twins = ${JSON.stringify(alone)};

/**
 * The longhands a pseudo-element takes, where the engines apply some and not others: the ones
 * it takes (\`only\`) or the ones it does not (\`except\`), whichever are fewer. A
 * pseudo-element left out takes every key. scripts/engine-pseudo.ts says how each was asked.
 */
export interface Applied {
${applied.map((one) => `  readonly ${quote(one.pseudo)}: ${sharedOf(one)};`).join("\n")}
}

${shared.map((one, index) => `type Applies${index} = { readonly ${one.field}: ${union(one.names.map(quote))} };`).join("\n\n")}

/** The lists of \`Applied\` as the run reads them. */
export interface AppliedLists {
  readonly [pseudo: string]: {
    readonly only?: ReadonlyArray<string>;
    readonly except?: ReadonlyArray<string>;
  };
}

export const applied: AppliedLists = {
${applied.map((one) => `  ${quote(one.pseudo)}: { ${one.field}: ${JSON.stringify(one.names)} },`).join("\n")}
};

/** The engines that read each pseudo-element, by its name. */
export interface PseudoEngines {
  readonly [pseudo: string]: string;
}

/**
 * By the pseudo-element, the engines that read it, where not every one does: what the build's
 * \`engines\` holds a look's pseudo-elements to.
 */
export const pseudoEngines: PseudoEngines = {
${(answers?.pseudos ?? [])
  .flatMap((pseudo) => {
    const engines = partly(answers?.pseudoReads(pseudo) ?? engineNames);

    return engines === undefined ? [] : [`  ${quote(pseudo)}: ${quote(engines)},`];
  })
  .join("\n")}
};

/** By the pseudo-element, the keys fewer engines apply there than read them, by those engines. */
export interface PseudoKeyEngines {
  readonly [pseudo: string]: Readonly<Record<string, ReadonlyArray<string>>>;
}

/**
 * By the pseudo-element, the keys fewer engines apply there than read the key, under the engines
 * that do: what the build's \`engines\` holds a key under a pseudo-element to, beside the key's
 * own engines. A key no plain element shows a change of is not measured, and not here. Two
 * pseudo-elements the engines apply the same keys to share one record.
 */
export const pseudoKeyEngines: PseudoKeyEngines = ((): PseudoKeyEngines => {
${(() => {
  const records = (answers?.pseudos ?? []).flatMap((pseudo) => {
    // An engine that reads the pseudo-element, computes no style of its own for it and is not
    // asked by drawing (Chromium's and WebKit's ::cue) applies no key there that can be
    // measured: it is not counted out. One the engine step draws in is measured by the picture.
    const pictured = drawStages.find((stage) => stage.pseudo === pseudo)?.engines ?? [];

    const unmeasured = (answers?.pseudoReads(pseudo) ?? []).filter(
      (engine) =>
        !pictured.includes(engine) &&
        rows.every((row) => !listed(answers?.file.applies[pseudo]?.[row.name]).includes(engine)),
    );

    const by = new Map<string, Array<string>>();

    for (const row of rows) {
      if (answers === undefined || listed(answers.file.plain[row.name]).length === 0) continue;

      const measured = listed(answers.file.applies[pseudo]?.[row.name]);

      const applying = engineNames.filter(
        (engine) =>
          measured.includes(engine) || (measured.length > 0 && unmeasured.includes(engine)),
      );

      if (applying.length > 0 && applying.length < answers.yes(`p|${row.name}`).length) {
        by.set(titled(applying), [...(by.get(titled(applying)) ?? []), row.name]);
      }
    }

    return by.size === 0
      ? []
      : [
          {
            pseudo,
            text: `{ ${[...by].map(([engines, keys]) => `${quote(engines)}: ${JSON.stringify(keys)}`).join(", ")} }`,
          },
        ];
  });

  const shared = [...new Set(records.map((record) => record.text))];

  return [
    ...shared.map((text, index) => `  const r${index} = ${text};`),
    "",
    "  return {",
    ...records.map((record) => `    ${quote(record.pseudo)}: r${shared.indexOf(record.text)},`),
    "  };",
  ].join("\n");
})()}
})();

/** The engines that read each form of a condition, by its name in the inventory. */
export interface ConditionEngines {
  readonly [form: string]: string;
}

/**
 * By a pseudo-class, the argument of \`::cue()\`, a media feature, a container feature or a form
 * of a query, the engines that read it, where not every one does: what the build's \`engines\`
 * holds a branch to.
 */
export const conditionEngines: ConditionEngines = {
${Object.entries(answers?.file.inventory ?? {})
  .flatMap(([id, engines]) => {
    const said = partly(listed(engines));

    // A pseudo-element whose argument is a state of it is held by the argument's form.
    return /^(?:selector\|:[^:]|selector\|::cue\(\)|media\||value\||container\||query\|)/.test(
      id,
    ) &&
      said !== undefined &&
      engines !== ""
      ? [`  ${quote(id)}: ${quote(said)},`]
      : [];
  })
  .join("\n")}
};

/** The longhands of the data no engine reads. A look refuses each by name. */
export const unread = [
${unread.map((name) => `  ${quote(name)},`).join("\n")}
] as const;
`;
};

const report = (made: Generated): string => {
  const counted = new Map<string, number>();

  for (const gone of made.out) counted.set(gone.why, (counted.get(gone.why) ?? 0) + 1);

  const typedByHand = made.rows.flatMap((row) =>
    row.byHand.length === 0
      ? []
      : [
          `  ${row.name}: ${row.byHand.join("  ¦  ")}${row.lacks === undefined ? "" : `  (lacks: ${row.lacks})`}`,
        ],
  );

  const gaps = made.rows.flatMap((row) =>
    row.untyped.length === 0 ? [] : [`  ${row.name}: ${row.untyped.join("  ¦  ")}`],
  );

  return [
    `${made.rows.length} longhands`,
    ...[...counted].map(([why, count]) => `${count} ${why}`),
    "",
    "By hand:",
    ...typedByHand,
    "",
    "Untyped:",
    ...gaps,
    "",
  ].join("\n");
};

if (process.argv[1] === import.meta.filename) {
  const made = generate();

  if (process.argv.includes("--report")) {
    process.stdout.write(report(made));
  } else {
    writeFileSync(target, made.text);
    writeFileSync(keyFile, `${JSON.stringify(made.keys, null, 2)}\n`);
  }
}
