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

import type { Range } from "../src/internal/table.ts";

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { definitionSyntax } from "css-tree";

import {
  added,
  also,
  byAxis,
  byHand,
  excluded,
  terminals,
  untyped,
  whole,
  type ByHand,
  type Stands,
} from "./by-hand.ts";

type Node = definitionSyntax.DSNode;

type Group = Extract<Node, { readonly type: "Group" }>;

type Multiplier = Extract<Node, { readonly type: "Multiplier" }>;

interface Feature {
  readonly name: string;
  readonly syntax?: string;
  readonly legacyAliasOf?: string;
  readonly longhands?: ReadonlyArray<string>;
  readonly logicalPropertyGroup?: string;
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
}

/** Why a property of the data is no key of a look. */
export interface Out {
  readonly css: string;
  readonly why: "alias" | "shorthand" | "physical" | "part" | "excluded";
  readonly reason: string;
  /** What is written in its place, where a sentence says so. */
  readonly write?: string;
}

export interface Generated {
  readonly rows: ReadonlyArray<Row>;
  readonly out: ReadonlyArray<Out>;
  readonly text: string;
  readonly keys: Readonly<Record<string, string>>;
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

const wide = ["inherit", "initial", "unset", "revert", "revert-layer"];

/** The value types whose numbers a range holds. */
const ranged = ["length", "length-percentage", "number", "integer", "percentage"];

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

// --- A grammar as keywords -------------------------------------------------------------------------

const combinedWords = (
  combinator: Group["combinator"],
  parts: ReadonlyArray<ReadonlyArray<string>>,
): ReadonlyArray<string> => {
  if (combinator === "|") return [...new Set(parts.flat())];

  // `a || b` is one or more of them, in the grammar's order.
  if (combinator === "||") {
    return parts
      .reduce<ReadonlyArray<string>>((sofar, part) => product(sofar, ["", ...part]), [""])
      .filter((text) => text !== "");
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
    // A browser drops a percentage where the grammar has `<length>`.
    percent: node.name === "length" ? false : undefined,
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
    kinds: (terminals[node.name] ?? []).filter((kind) => kind !== "~frames"),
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
    percent,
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
    return parts
      .reduce<ReadonlyArray<Sequence>>((sofar, part) => chained(sofar, [[], ...part]), [[]])
      .filter((sequence) => sequence.length > 0);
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

// The longhands of a shorthand a look sets as one key, each with the sentence that says so.
const partsOf = (context: Context): ReadonlyMap<string, string> => {
  const parts = new Map<string, string>();

  for (const [name, one] of Object.entries(whole)) {
    const longhands = context.properties.get(name)?.longhands;

    if (longhands === undefined) throw new Error(`whole: ${name} is no shorthand`);

    for (const longhand of longhands) {
      if (one.keeps?.includes(longhand) !== true) {
        parts.set(longhand, `set by ${camel(name)}: ${one.reason}`);
      }
    }
  }

  return parts;
};

// The other spelling of a property that has two, where this one is not the look's: the
// flow-relative one of a physical property, and the axis of a group a look spells by axis.
const twinOf = (
  groups: ReadonlyMap<string, ReadonlyArray<string>>,
  property: Feature,
): string | undefined => {
  const members = groups.get(property.logicalPropertyGroup ?? "") ?? [];
  const logical = logicalOf(property.name).find((spelling) => members.includes(spelling));
  const axis = byAxis.includes(property.logicalPropertyGroup ?? "");

  if (logical !== undefined) return axis ? undefined : logical;

  return axis ? members.find((member) => logicalOf(member).includes(property.name)) : undefined;
};

const isShorthand = (property: Feature): boolean =>
  property.longhands !== undefined && !Object.hasOwn(whole, property.name);

// Why one property is no key, or `undefined` for a key or a shorthand.
const leftOut = (
  property: Feature,
  parts: ReadonlyMap<string, string>,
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

  if (Object.hasOwn(excluded, css)) return { css, why: "excluded", reason: excluded[css] ?? "" };

  const part = parts.get(css);

  if (part !== undefined) return { css, why: "part", reason: part };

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

const sorted = (data: Data, context: Context): Sorted => {
  for (const name of Object.keys({ ...excluded, ...byHand, ...untyped, ...also })) {
    if (!context.properties.has(name)) {
      throw new Error(`scripts/by-hand.ts names ${name}, which the data lacks`);
    }
  }

  const groups = groupsOf(data);
  const parts = partsOf(context);
  const out: Array<Out> = [];
  const kept: Array<Feature> = [];
  const shorthands: Array<Feature> = [];

  for (const property of data.properties) {
    const gone = leftOut(property, parts, twinOf(groups, property));

    if (gone !== undefined) out.push(gone);
    else if (isShorthand(property)) shorthands.push(property);
    else kept.push(property);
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
    kinds: [...each.kinds].filter((kind) => kind !== "~frames"),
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

// One range for a key: the one every number and length of its grammar shares. A length is no
// percentage where the grammar has `<length>` and no percentage.
const rangeFor = (reading: Reading): Range | undefined => {
  const more = also[reading.css];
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
    percent: lengthOnly && reading.hand === undefined ? false : undefined,
  });

  const range = more?.range ?? reading.hand?.range ?? read;

  return Object.keys(range).length === 0 ? undefined : range;
};

const readingOf = (context: Context, property: Feature): Reading => {
  const { name: css, syntax } = property;

  if (syntax === undefined) {
    throw new Error(`${css} has no grammar: exclude it in scripts/by-hand.ts`);
  }

  const hand = byHand[css];

  const reading: Reading = {
    css,
    hand,
    gap: untyped[css] ?? {},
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
      kinds: hand.kinds.filter((kind) => kind !== "~frames"),
      words: [],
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

const rowOf = (reading: Reading, key: string): Row => {
  const more = also[reading.css];
  const kinds = new Set<Stands>([...reading.kinds, ...(more?.kinds ?? [])]);
  const words = [...reading.words, ...(more?.words ?? [])];

  return compact<Row>({
    name: camel(reading.css),
    css: reading.css,
    key,
    kinds: [...kinds].filter((kind) => kind !== "~frames"),
    words: [...new Set(words)].filter((word) => !wide.includes(word)),
    frames: kinds.has("~frames"),
    range: rangeFor(reading),
    many: reading.many,
    seqs: reading.seqs.length === 0 ? undefined : reading.seqs,
    byHand: [...reading.covered],
    untyped: [...reading.missed],
    lacks: reading.hand?.lacks,
  });
};

export const generate = (): Generated => {
  const data = load();
  const context = contextOf(data);
  const { kept, out } = sorted(data, context);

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

  const rows = [
    ...readings.map((reading) => rowOf(reading, keyFor(camel(reading.css)))),
    ...Object.entries(added).map(([name, spec]) =>
      compact<Row>({
        name,
        css: "",
        key: keyFor(name),
        kinds: spec.kinds,
        words: spec.words,
        frames: false,
        range: spec.range,
        many: undefined,
        seqs: undefined,
        byHand: [],
        untyped: [],
        lacks: undefined,
      }),
    ),
  ];

  return { rows, out, text: print(rows, out, keys), keys };
};

// --- The file --------------------------------------------------------------------------------------

const quote = (word: string): string => JSON.stringify(word);

const union = (members: ReadonlyArray<string>): string =>
  members.length === 0 ? "never" : [...new Set(members)].join(" | ");

// `In["length" | "number"]`, and no union of the two: the text forms of one kind are among
// those of another, which a union written out says twice.
const taking = (slot: Slot): ReadonlyArray<string> => [
  ...(slot.kinds.length === 0 ? [] : [`In[${slot.kinds.map(quote).join(" | ")}]`]),
  ...slot.words.map(quote),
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
  ];

  return `  ${row.name}: { ${fields.join(", ")} },`;
};

const valueOf = (row: Row): string => {
  const { many } = row;

  const own = [
    ...taking(row),
    ...(row.frames ? ["Frames<string>"] : []),
    ...sequences(row.seqs),
    ...(many === undefined
      ? []
      : [`List<${union([...taking(many), ...sequences(many.seqs)])}, string>`]),
    "Wide",
  ];

  return `  readonly ${row.name}: ${union(own)};`;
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
  keys: Readonly<Record<string, string>>,
): string => {
  // A name that is a key of a look, a group among them, has no sentence.
  const moved = out.flatMap((gone) =>
    gone.write === undefined || Object.hasOwn(keys, camel(gone.css))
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

import type { Frames, In, List, Seq } from "../Css.ts";
import type { Spec } from "./table.ts";

/** The keywords every property takes. */
export type Wide = ${union(wide.map(quote))};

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

export const longhands: Readonly<Record<keyof Props, Spec>> = {
${rows.map(specOf).join("\n")}
};

/** A physical, a legacy or a shorthand name of a property, with what a look writes in its place. */
export const renamed = {
${moved.join("\n")}
} as const;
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
