// The property table against the W3C's data of CSS: that the committed table is what the
// generator writes, that every longhand of the data is a key of a look or is left out for a
// reason, and that every key is set by a value of each kind and each keyword it takes.
import type { Kind } from "../src/Css.ts";
import type { Many, Range, Sequence, Slot, Spec } from "../src/internal/table.ts";

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { byHand, excluded, untyped } from "../scripts/by-hand.ts";
import { camel, generate } from "../scripts/properties.ts";
import * as Css from "../src/Css.ts";
import { group, kebab, longhand, movedTo } from "../src/internal/table.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";
import { fresh } from "./fresh.ts";
import { said } from "./thrown.ts";
import { untyped as loosely } from "./untyped.ts";

const made = generate();

const root = path.join(import.meta.dirname, "..");

interface Property {
  readonly name: string;
  readonly legacyAliasOf?: string;
  readonly longhands?: ReadonlyArray<string>;
}

// SAFETY: the data's own file; only the names and two optional fields of a property are read.
const data = JSON.parse(
  readFileSync(createRequire(import.meta.url).resolve("@webref/css/css.json"), "utf8"),
) as { readonly properties: ReadonlyArray<Property> };

describe("the generated table", () => {
  it("is what scripts/properties.ts writes from the data", () => {
    expect(readFileSync(path.join(root, "src/internal/properties.ts"), "utf8")).toBe(made.text);
  });

  it("has the keys scripts/property-keys.json holds, and adds none it does not", () => {
    // SAFETY: the committed keys, a record of names and letters.
    const held = JSON.parse(
      readFileSync(path.join(root, "scripts/property-keys.json"), "utf8"),
    ) as Readonly<Record<string, string>>;

    expect(made.keys).toEqual(held);
    expect(made.rows.filter((row) => held[row.name] !== row.key)).toEqual([]);
  });
});

describe("every longhand of the data", () => {
  it("is a key of a look, or is left out with a reason", () => {
    const longhands = data.properties.filter(
      (property) => property.legacyAliasOf === undefined && property.longhands === undefined,
    );

    const out = new Map(made.out.map((gone) => [gone.css, gone]));

    const unset = longhands
      .filter((property) => longhand(camel(property.name)) === undefined)
      .filter((property) => (out.get(property.name)?.reason ?? "") === "")
      .map((property) => property.name);

    expect(longhands.length).toBeGreaterThan(600);
    expect(unset).toEqual([]);
  });

  it("that is left out for its other spelling names a key a look has", () => {
    const named = made.out
      .filter((gone) => gone.why === "physical" || gone.why === "alias")
      .map((gone) => ({ css: gone.css, key: (gone.write ?? "").replace(/^write /, "") }));

    expect(named.length).toBeGreaterThan(100);
    expect(
      named.filter(
        ({ key }) =>
          longhand(key) === undefined && group(key) === undefined && movedTo(key) === undefined,
      ),
    ).toEqual([]);
  });

  it("is counted: a change of the data changes these numbers", () => {
    const count = (why: string): number => made.out.filter((gone) => gone.why === why).length;

    expect({
      longhands: made.rows.length,
      aliases: count("alias"),
      shorthands: count("shorthand"),
      physical: count("physical"),
      parts: count("part"),
      excluded: count("excluded"),
      byHand: Object.keys(byHand).length,
      untyped: Object.keys(untyped).length,
    }).toEqual({
      longhands: 521,
      aliases: 64,
      shorthands: 160,
      physical: 56,
      parts: 14,
      excluded: 29,
      byHand: 56,
      untyped: 40,
    });
  });

  it("has a reason for each name left out by hand, and for each part that is untyped", () => {
    const reasons = [
      ...Object.values(excluded),
      ...Object.values(untyped).flatMap((parts) => Object.values(parts)),
    ];

    expect(reasons.filter((reason) => reason.trim().length < 10)).toEqual([]);
  });
});

// One value of each kind: a text form where the kind has one, and a constructor's where it has
// none. A kind with no member here does not compile, so no kind is without a value.
const samples: Readonly<Record<Exclude<Kind, "list" | "seq" | "number">, Css.Item>> = {
  color: "#102030",
  length: "10px",
  time: "1s",
  angle: "10deg",
  percentage: "10%",
  resolution: "2dppx",
  easing: Css.steps(3, "jump-none"),
  shadow: Css.shadow({ y: "1px", color: "#000000" }),
  properties: Css.props("color"),
  fontFamily: Css.fontStack("Inter", "sans-serif"),
  position: Css.position(["right", "4px"], ["bottom", "4px"]),
  string: Css.str("a"),
  tracks: Css.tracks([Css.lines("a"), "1fr"]),
  times: Css.durations("1s", "2s"),
  pair: Css.xy("1px", "2px"),
  clip: Css.circle("10px", "center"),
  image: Css.conicGradient({ from: "90deg" }, "#000000", "#ffffff"),
  timeline: Css.view("inline"),
  corner: Css.superellipse(2),
  filter: Css.filter({ blur: "1px" }),
  textShadow: Css.textShadow({ y: "1px", color: "#000000" }),
  span: Css.span(2),
  factors: Css.factors(1, 2),
  url: Css.url("/a.png"),
  ident: Css.ident("thing"),
  dashed: Css.dashed("thing"),
  ratio: Css.ratio(16, 9),
  transform: Css.transform({ skewX: "4deg" }),
  symbols: Css.symbols("cyclic", "*"),
  ray: Css.ray("45deg"),
  feature: Css.feature("liga", 0),
  range: Css.range("entry", "25%"),
  areas: Css.areas(["a", "b"]),
  turned: Css.turned("x", "45deg"),
  content: Css.content([Css.str("a"), "open-quote"]),
  quotes: Css.quotes(["«", "»"]),
  slant: Css.oblique("14deg"),
  cursor: Css.cursor(Css.url("/a.png"), "pointer"),
  reversed: Css.reversed(Css.ident("thing")),
};

// A number its key reads: 1, or the nearest the range has.
const numberIn = (range: Range | undefined): number => {
  if (range?.max !== undefined && range.max < 1) return range.max;

  return Math.max(range?.min ?? 1, 1);
};

const sample = (kind: Kind, range: Range | undefined): Css.Item =>
  kind === "number" || kind === "list" || kind === "seq" ? numberIn(range) : samples[kind];

const ofSlot = (slot: Slot, range?: Range): ReadonlyArray<Css.Item> => [
  ...slot.kinds.map((kind) => sample(kind, slot.range ?? range)),
  ...slot.words,
];

// A sequence of the table has two slots or more, and each has a value.
const ofSequence = (sequence: Sequence): Css.Item =>
  loosely(Css.seq)(...sequence.map((slot) => ofSlot(slot)[0]));

/** What is written for a key of a look in these tests: a value, or keyframes. */
type Written = Css.Item | Css.Frames<string>;

// What a look draws for one key, or the sentence it was refused with.
const drawn = (name: string, value: Written): string => {
  let css = "";

  const refusal = said(() => {
    css = Sheet.css(loosely(Look.make)({ [name]: value }));
  });

  return refusal === "nothing" ? css : `REFUSED ${refusal}`;
};

// A list of the key's own values, two where the key takes two.
const listOf = (many: Many, range: Range | undefined): ReadonlyArray<Written> => {
  const items = [...ofSlot(many, range), ...(many.seqs ?? []).map((one) => ofSequence(one))];
  const count = Math.max(many.min, Math.min(many.max ?? 2, 2));

  return items.length === 0
    ? []
    : [loosely(Css.list)(...Array.from({ length: count }, (_, at) => items[at % items.length]))];
};

// One value of each kind a key takes, each keyword, each sequence and a list.
const valuesOf = (spec: Spec, frames: Css.Frames<string>): ReadonlyArray<Written> => [
  ...ofSlot(spec, spec.range),
  ...(spec.frames ? [frames] : []),
  ...(spec.seqs ?? []).map((one) => ofSequence(one)),
  ...(spec.many === undefined ? [] : listOf(spec.many, spec.range)),
];

describe("every key of the table", () => {
  const frames = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

  // The rows by the first letter of their names: a test a letter, each with a store of its own,
  // so that no test draws the six thousand looks of the table at once.
  const letters = [...new Set(made.rows.map((row) => row.name.slice(0, 1).toLowerCase()))];

  it.each(letters)(
    "%s…: is set by a value of each kind it takes, each keyword, each list and each sequence",
    (letter) => {
      fresh();

      const wrong: Array<string> = [];

      for (const row of made.rows.filter((one) => one.name.toLowerCase().startsWith(letter))) {
        const spec = longhand(row.name);
        const values = spec === undefined ? [] : valuesOf(spec, frames);

        if (values.length === 0) wrong.push(`${row.name} takes nothing`);

        // The stylesheet has the property under the data's own name; a prefixed spelling may
        // stand before it.
        const declared = new RegExp(`[{;]${row.css}:`);

        for (const value of values) {
          const css = drawn(row.name, value);

          if (css.startsWith("REFUSED") || !(row.css === "" || declared.test(css))) {
            wrong.push(`${row.name}: ${css.slice(0, 200)}`);
          }
        }
      }

      expect(wrong).toEqual([]);
    },
  );

  it("is set more than five thousand times by those tests", () => {
    const values = made.rows.flatMap((row) => {
      const spec = longhand(row.name);

      return spec === undefined ? [] : valuesOf(spec, frames);
    });

    expect(values.length).toBeGreaterThan(5000);
  });

  it("is named in CSS as the data names it", () => {
    expect(
      made.rows
        .filter((row) => row.css !== "" && kebab(row.name) !== row.css)
        .map((row) => row.name),
    ).toEqual([]);
  });

  it("refuses a value of a kind it does not take", () => {
    expect(drawn("columnCount", "10px")).toBe(
      'REFUSED columnCount: "10px" is not taken. It takes a number, "auto".',
    );
    expect(drawn("writingMode", "sideways")).toBe(
      'REFUSED writingMode: "sideways" is not taken. It takes "horizontal-tb", "vertical-rl", "vertical-lr", "sideways-rl", "sideways-lr".',
    );
    expect(drawn("borderBlockStartWidth", "50%")).toBe(
      'REFUSED borderBlockStartWidth: "50%" is not taken. It takes a length that is no percentage, 0 or more.',
    );
  });
});
