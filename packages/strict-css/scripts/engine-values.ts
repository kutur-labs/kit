// The questions a browser engine is asked about a row of the property table: the property, each
// keyword, values that stand for each kind, each sequence and a list. scripts/engines.ts asks
// them of the draft table, and test/browser/engines.test.ts of the committed one.

import type { Question } from "./engine-probe.ts";
import type { Tried } from "./engine-pseudo.ts";
import type { Many, Row, Sequence, Slot } from "./properties.ts";

/** CSS texts by what they stand for: a kind of value. */
export interface Standing {
  readonly [kind: string]: ReadonlyArray<string>;
}

/** One CSS text by what it stands for: a part of a grammar. */
export interface Texts {
  readonly [part: string]: string;
}

/**
 * CSS text that stands for a kind: a kind is read by a property when an engine keeps one of
 * these. Several where the kind is several value types of CSS (`tracks` is a track list, a
 * flexible length and a line name).
 */
export const standing: Standing = {
  color: ["#102030"],
  length: ["1px", "1%"],
  number: ["1"],
  time: ["1s"],
  angle: ["10deg"],
  percentage: ["10%"],
  resolution: ["2dppx"],
  easing: ["steps(3,jump-none)", "cubic-bezier(0,0,1,1)"],
  shadow: ["0 1px #000"],
  properties: ["opacity", "opacity,color"],
  fontFamily: ["Inter,sans-serif"],
  position: ["right 4px bottom 4px", "center", "1px 2px"],
  string: ['"a"'],
  tracks: ["1fr", "[a] 1fr", "repeat(2,1fr)", "minmax(1px,1fr)", "subgrid [a]"],
  pair: ["1px 2px"],
  clip: ["circle(10px)", "inset(1px)", 'path("M0 0L1 1")'],
  image: ["linear-gradient(#000,#fff)"],
  timeline: ["view(inline)", "scroll()"],
  corner: ["superellipse(2)"],
  filter: ["blur(1px)"],
  textShadow: ["0 1px #000"],
  span: ["span 2"],
  factors: ["1 2"],
  url: ['url("/a.png")'],
  ident: ["thing"],
  dashed: ["--thing"],
  ratio: ["16/9"],
  transform: ["skewX(4deg)"],
  symbols: ['symbols(cyclic "*")'],
  ray: ["ray(45deg)"],
  feature: ['"liga" 0'],
  axis: ['"wght" 625'],
  range: ["entry 25%"],
  areas: ['"a b"'],
  turned: ["x 45deg"],
  content: ['"a" open-quote'],
  quotes: ['"«" "»"'],
  slant: ["oblique 14deg"],
  cursor: ['url("/a.png"),pointer'],
  reversed: ["reversed(thing)"],
  path: ['path("M0 0L1 1")'],
  order: ["stroke fill"],
  counterStyle: ["thing"],
  fallback: ["--thing"],
  page: ["thing"],
  transition: ["thing"],
  transitionClass: ["thing", "thing other"],
  anchor: ["--thing"],
};

// A number its property reads: 1, or the nearest its range has.
const numberIn = (slot: Slot, row: Row): string => {
  const range = slot.range ?? row.range;

  if (range?.max !== undefined && range.max < 1) return String(range.max);

  return String(Math.max(range?.min ?? 1, 1));
};

const standingFor = (kind: string, slot: Slot, row: Row): ReadonlyArray<string> =>
  kind === "number" ? [numberIn(slot, row)] : (standing[kind] ?? []);

// What is written in a slot, the likeliest first.
const written = (slot: Slot, row: Row): ReadonlyArray<string> => [
  ...slot.kinds.flatMap((kind) => standingFor(kind, slot, row).slice(0, 1)),
  ...slot.words,
];

/** How many ways a sequence or a list is asked. */
const ways = 4;

const sequenceTexts = (sequence: Sequence, row: Row): ReadonlyArray<string> => {
  const slots = sequence.map((slot) => written(slot, row));

  return Array.from({ length: ways }, (_, way) =>
    slots.map((options) => options[way % options.length] ?? "").join(" "),
  );
};

const listTexts = (many: Many, row: Row): ReadonlyArray<string> => {
  const items = [
    ...written(many, row),
    ...(many.seqs ?? []).flatMap((sequence) => sequenceTexts(sequence, row).slice(0, 1)),
  ];

  const count = Math.max(many.min, Math.min(many.max ?? 2, 2));

  return Array.from({ length: Math.min(ways, items.length) }, (_, way) =>
    Array.from({ length: count }, (__, at) => items[(way + at) % items.length] ?? "").join(
      many.sep === "," ? "," : " ",
    ),
  );
};

/** The id of the question about a sequence: by its first text, which a filtered table keeps. */
export const sequenceId = (row: Row, sequence: Sequence): string =>
  `s|${row.name}|${sequenceTexts(sequence, row)[0] ?? ""}`;

/** The id of the question about a part of a grammar no look writes. */
export const untypedId = (row: Row, part: string): string => `u|${row.name}|${part}`;

/** The declarations a stylesheet has for a property and a value's text. */
export type Declared = (property: string, text: string) => string;

/** `fontSmoothing` as the emitter is given it: a row the data lacks has no CSS name of its own. */
export const propertyOf = (row: Row): string =>
  row.css === "" ? row.name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`) : row.css;

// The kinds of a row whose numbers a range holds, a list's among them.
const measures = (row: Row): ReadonlyArray<string> => [...row.kinds, ...(row.many?.kinds ?? [])];

/** The questions of one row. */
export const questionsOf = (
  row: Row,
  declared: Declared,
  samples: Texts = {},
): ReadonlyArray<Question> => {
  const property = propertyOf(row);

  const ask = (id: string, text: string): Question => ({
    id,
    declarations: declared(property, text),
  });

  return [
    ask(`p|${row.name}`, "inherit"),
    ...row.words.map((word) => ask(`w|${row.name}|${word}`, word)),
    ...row.kinds.flatMap((kind) =>
      standingFor(kind, row, row).map((text) => ask(`k|${row.name}|${kind}`, text)),
    ),
    ...(row.seqs ?? []).flatMap((sequence) =>
      sequenceTexts(sequence, row).map((text) => ask(sequenceId(row, sequence), text)),
    ),
    ...(row.many === undefined
      ? []
      : listTexts(row.many, row).map((text) => ask(`m|${row.name}`, text))),
    // A part of the grammar no look writes: asked, so that one an engine reads is known.
    ...row.untyped.flatMap((part) =>
      samples[part] === undefined ? [] : [ask(untypedId(row, part), samples[part] ?? "")],
    ),
    // What the numbers of the key may be: a percentage where it takes a length, and a number
    // or a length below 0.
    ...(measures(row).includes("length")
      ? [ask(`c|${row.name}`, "1%"), ask(`n|${row.name}|length`, "-1px")]
      : []),
    // Whether the key reads a size of an anchor, where the data says it does.
    ...(row.range?.anchorSize === true ? [ask(`z|${row.name}`, "anchor-size(width)")] : []),
    ...(measures(row).includes("number") ? [ask(`n|${row.name}|number`, "-1")] : []),
    ...(measures(row).includes("percentage") ? [ask(`n|${row.name}|percentage`, "-1%")] : []),
    ...(measures(row).includes("time") ? [ask(`n|${row.name}|time`, "-1s")] : []),
  ];
};

/** How many values of a key are tried on a pseudo-element. */
const tries = 4;

/**
 * Each key of the table as a pseudo-element is asked about it: declarations of a text for each
 * of its kinds and of its first keywords, read back under the name the stylesheet writes and
 * the names an engine expands the property into.
 */
export const triedOf = (
  rows: ReadonlyArray<Row>,
  declared: Declared,
  alone: Readonly<Record<string, string>>,
  sets: Readonly<Record<string, ReadonlyArray<string>>>,
): ReadonlyArray<Tried> =>
  rows.map((row) => {
    const property = propertyOf(row);

    const texts = [
      ...row.kinds.flatMap((kind) => (standing[kind] ?? []).slice(0, 1)),
      ...row.words,
    ].slice(0, tries);

    return {
      name: row.name,
      reads: [alone[property] ?? property, ...(sets[property] ?? [])],
      declarations: texts.map((text) => declared(property, text)),
    };
  });
