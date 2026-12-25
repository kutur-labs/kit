// The property table against the W3C's data of CSS: that the committed table is what the
// generator writes, that every longhand of the data is a key of a look or is left out for a
// reason, and that every key is set by a value of each kind and each keyword it takes.
import type { Kind } from "../src/Css.ts";
import type { Many, Range, Sequence, Slot, Spec } from "../src/internal/table.ts";

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { Predicate } from "effect";
import { describe, expect, it } from "vitest";

import { byHand, excluded, grouped, untyped, untypedSamples } from "../scripts/by-hand.ts";
import { untypedId } from "../scripts/engine-values.ts";
import { answersFrom, answersOf, pinned } from "../scripts/engines-data.ts";
import { askedOf, hashOf } from "../scripts/engines.ts";
import { camel, generate, generateFrom } from "../scripts/properties.ts";
import * as Cond from "../src/Cond.ts";
import * as CounterStyle from "../src/CounterStyle.ts";
import * as Css from "../src/Css.ts";
import * as FontFace from "../src/FontFace.ts";
import * as FontFeatures from "../src/FontFeatures.ts";
import * as FontPalette from "../src/FontPalette.ts";
import { fromFields, lookOf } from "../src/internal/look.ts";
import { markOf } from "../src/internal/mark.ts";
import { constructed, group, groups, kebab, longhand, movedTo } from "../src/internal/table.ts";
import { isComposed, kindOf } from "../src/internal/value.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Page from "../src/Page.ts";
import * as PositionTry from "../src/PositionTry.ts";
import * as Sheet from "../src/Sheet.ts";
import * as ViewTransition from "../src/ViewTransition.ts";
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

/** The keys whose property the data calls a shorthand of another key's: `[shorthand, longhand]`. */
const specPairs = (rows: typeof made.rows): ReadonlyArray<readonly [string, string]> => {
  const keyed = new Set(rows.map((row) => row.css));

  return data.properties.flatMap((property) =>
    keyed.has(property.name)
      ? (property.longhands ?? [])
          .filter((name) => name !== property.name && keyed.has(name))
          .map((name) => [property.name, name] as const)
      : [],
  );
};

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

    // A property the engines read under a prefixed name alone is a key by the name less it.
    const prefixed = new Set(made.rows.map((row) => row.prefixed));

    const unset = longhands
      .filter((property) => !prefixed.has(property.name))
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

  // A refusal that names a shorthand a look refuses too sends the author from one refusal to
  // another: `maskPositionY` once named `mask`.
  it("that is left out as set by another names a key a look takes", () => {
    const named = made.out
      .filter((gone) => gone.why === "sets")
      .flatMap((gone) => (gone.write ?? "").replace(/^write /, "").split(", "));

    expect(named).toContain("maskPosition");
    expect(named.filter((key) => longhand(key) === undefined && group(key) === undefined)).toEqual(
      [],
    );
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
      unread: count("unread"),
      // Beyond the data: a property another key's sets, and one engine's own prefixed one.
      sets: count("sets"),
      vendor: count("vendor"),
      // The keys the engines alone give, and what discovery added to the rows of the data.
      prefixed: made.rows.filter((row) => row.prefixed !== undefined).length,
      beyond: made.rows.filter((row) => Object.hasOwn(answers?.file.beyond ?? {}, row.css)).length,
      foundWords: made.rows.reduce(
        (sum, row) =>
          sum +
          (answers?.found(row.css).words ?? []).filter((word) => row.words.includes(word)).length,
        0,
      ),
      foundKinds: made.rows.reduce(
        (sum, row) =>
          sum +
          (answers?.found(row.css).kinds ?? []).filter((kind) => row.kinds.includes(kind)).length,
        0,
      ),
      byHand: Object.keys(byHand).length,
      untyped: Object.keys(untyped).length,
      // The physical keywords dropped where the flow-relative one is read (`physicalWords`).
      physicalWords: made.rows.reduce(
        (sum, row) => sum + Object.keys(row.physical ?? {}).length,
        0,
      ),
    }).toEqual({
      longhands: 424,
      aliases: 63,
      shorthands: 161,
      physical: 56,
      parts: 14,
      excluded: 24,
      unread: 118,
      sets: 13,
      vendor: 23,
      prefixed: 13,
      beyond: 4,
      foundWords: 144,
      foundKinds: 18,
      byHand: 68,
      untyped: 33,
      physicalWords: 96,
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
  pair: Css.xy("1px", "2px"),
  clip: Css.circle("10px", "center"),
  rect: Css.inset("10px"),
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
  axis: Css.axis("wght", 625),
  range: Css.range("entry", "25%"),
  areas: Css.areas(["a", "b"]),
  turned: Css.turned("x", "45deg"),
  content: Css.content([Css.str("a"), "open-quote"], { alt: "a" }),
  quotes: Css.quotes(["«", "»"]),
  slant: Css.oblique("14deg"),
  cursor: Css.cursor([Css.url("/a.png")], "pointer"),
  counterStyle: CounterStyle.make({ system: "cyclic", symbols: ["*"] }),
  palette: FontPalette.make(
    FontFace.family(FontFace.make({ sources: [FontFace.local("Thing")] })),
    {
      base: 1,
    },
  ),
  fallback: PositionTry.make({ insetBlockStart: "0px" }),
  page: Page.make({ size: "a4" }),
  transition: ViewTransition.make("propertiesTestSample", { group: { animationDuration: "1s" } }),
  transitionClass: ViewTransition.makeClass("propertiesTestSample", { old: { opacity: 0 } }),
  anchor: Css.anchorName("thing"),
  reversed: Css.reversed(Css.ident("thing")),
  path: Css.path("M0 0L1 1"),
  size: Css.calcSize("max-content", (size) => Css.times(size, 2)),
  autoSize: Css.calcSize("auto", (size) => Css.times(size, 2)),
  rangeLimit: Css.dynamicRangeLimitMix("standard", 50, "constrained"),
  alternates: FontFeatures.alternates(
    FontFeatures.make(FontFace.family(FontFace.make({ sources: [FontFace.local("Thing")] })), {
      swash: { thing: 1 },
    }),
    { swash: "thing" },
  ),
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

// The keywords of `content` a screen reader reads nothing of.
const unsaid: ReadonlyArray<unknown> = ["none", "normal", "inherit", "initial", "unset", "revert"];

// A value as a reader is owed it: the text of `content` is the empty string, which a screen
// reader reads as nothing, and its other pieces are written through `Css.content` with an alt;
// and smooth scrolling is for a reader who did not ask for less motion, as `Motion.smoothScroll`
// writes it. Each refusal of the other form is held in test/access.test.ts.
const owed = (name: string, value: Written): Written | Readonly<Record<string, Written>> =>
  name === "content" && value === samples.string
    ? Css.str("")
    : name === "content" &&
        !unsaid.includes(value) &&
        !(Predicate.isString(value) && value.startsWith("revert")) &&
        !(isComposed(value) && kindOf(value) === "content")
      ? loosely(Css.content)([value], { alt: "" })
      : name === "scrollBehavior" && value === "smooth"
        ? { [Cond.not(Cond.reducedMotion)]: value }
        : value;

// The keys a constructor writes past what a look takes, and those a look takes in a narrow form
// alone (a Surface's fill and scheme, an opacity, a filter, a blend, a decoration's thickness, a
// stroke of text, a size of a type scale): each is held to the table as the constructor writes
// it, which is what the run reads of it.
const written: ReadonlySet<string> = new Set([
  ...Object.keys(constructed),
  "fontSize",
  "opacity",
  "filter",
  "backdropFilter",
  "mixBlendMode",
  "scrollBehavior",
  "textDecorationThickness",
  "WebkitTextStrokeWidth",
]);

// What a look draws for one key, or the sentence it was refused with.
const drawn = (name: string, value: Written): string => {
  let css = "";

  const refusal = said(() => {
    const fields = { [name]: owed(name, value) };

    css = Sheet.css(
      written.has(name)
        ? // SAFETY: a key of the table and a value of it, which `fromFields` reads again.
          lookOf(fromFields("Look.make", fields as never, markOf, written))
        : loosely(Look.make)(fields),
    );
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
  // The rows by the first letter of their names: a test a letter, each with a store of its own,
  // so that no test draws the six thousand looks of the table at once.
  const letters = [...new Set(made.rows.map((row) => row.name.slice(0, 1).toLowerCase()))];

  it.each(letters)(
    "%s…: is set by a value of each kind it takes, each keyword, each list and each sequence",
    (letter) => {
      fresh();

      // Made in this store: keyframes the store does not hold count as moving.
      const frames = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
      const wrong: Array<string> = [];

      for (const row of made.rows.filter((one) => one.name.toLowerCase().startsWith(letter))) {
        const spec = longhand(row.name);
        const values = spec === undefined ? [] : valuesOf(spec, frames);

        if (values.length === 0) wrong.push(`${row.name} takes nothing`);

        // The stylesheet has the property under the data's own name; a prefixed spelling may
        // stand before it.
        const declared = new RegExp(`[{;]${row.css}:`);

        for (const value of values) {
          // A text color of a keyword of the engine's own color is refused (test/access.test.ts,
          // "refuses a text color of the engine's own color").
          if (
            (row.name === "color" || row.name === "WebkitTextFillColor") &&
            ["initial", "revert", "revert-layer", "revert-rule"].some((word) => word === value)
          ) {
            continue;
          }

          const css = drawn(row.name, value);

          if (css.startsWith("REFUSED") || !(row.css === "" || declared.test(css))) {
            wrong.push(`${row.name}: ${css.slice(0, 200)}`);
          }
        }
      }

      expect(wrong).toEqual([]);
    },
  );

  it("is set more than four thousand times by those tests", () => {
    const frames = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

    const values = made.rows.flatMap((row) => {
      const spec = longhand(row.name);

      return spec === undefined ? [] : valuesOf(spec, frames);
    });

    expect(values.length).toBeGreaterThan(4000);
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

const answers = answersOf();

describe("what the engines were asked: scripts/engines.json", () => {
  it("was written for the versions of the engines the pinned Playwright installs", () => {
    expect(answers?.file.engines).toEqual(pinned());
  });

  it("answers what the draft table asks now: run scripts/engines.ts where it does not", () => {
    expect(answers).toBeDefined();
    expect(answers === undefined ? "" : hashOf(askedOf(answers.file))).toBe(answers?.file.asked);
  });

  // The generator against answers of its own: what no engine reads leaves the table, whatever
  // the committed answers say of it.
  it("drops a list, a kind, a keyword and a sequence that no engine reads", () => {
    const file = answers?.file;

    if (file === undefined) throw new Error("scripts/engines.json is missing");

    const before = made.rows.find((row) => row.name === "transitionDuration");
    const translate = made.rows.find((row) => row.name === "translate");

    expect(before?.many).toBeDefined();
    expect(before?.kinds).toContain("time");
    expect(translate?.words).toContain("none");

    const without = generateFrom(
      answersFrom({
        ...file,
        answers: {
          ...file.answers,
          "m|transitionDuration": "",
          "k|transitionDuration|time": "",
          "w|translate|none": "",
        },
      }),
    ).rows;

    const after = without.find((row) => row.name === "transitionDuration");

    expect(after?.many).toBeUndefined();
    expect(after?.kinds).not.toContain("time");
    expect(without.find((row) => row.name === "translate")?.words).not.toContain("none");
    expect(without.find((row) => row.name === "translate")?.unread).toContain("none");
  });

  it("never had CSS.supports contradict a declaration read back", () => {
    expect(answers?.file.lies).toEqual({ chromium: 0, firefox: 0, webkit: 0 });
  });

  it("leaves no key in the table that no engine reads, and no keyword of one", () => {
    const read = (id: string): boolean => (answers?.yes(id).length ?? 0) > 0;

    expect(made.rows.filter((row) => !read(`p|${row.name}`)).map((row) => row.name)).toEqual([]);
    expect(
      made.rows.flatMap((row) =>
        row.words.filter((word) => !read(`w|${row.name}|${word}`)).map((word) => [row.name, word]),
      ),
    ).toEqual([]);
    expect(
      made.rows.flatMap((row) =>
        row.kinds.filter((kind) => !read(`k|${row.name}|${kind}`)).map((kind) => [row.name, kind]),
      ),
    ).toEqual([]);
  });

  it("counts what the engines read of the draft table", () => {
    const words = (rows: typeof made.rows): number =>
      rows.reduce((count, row) => count + row.words.length, 0);

    const missing = (engine: "chromium" | "firefox" | "webkit") => ({
      keys: made.rows.filter((row) => answers?.yes(`p|${row.name}`).includes(engine) !== true)
        .length,
      keywords: made.rows.reduce(
        (count, row) =>
          count +
          row.words.filter(
            (word) => answers?.yes(`w|${row.name}|${word}`).includes(engine) !== true,
          ).length,
        0,
      ),
    });

    expect({
      draftKeys: generateFrom(undefined).rows.length,
      keys: made.rows.length,
      draftKeywords: words(generateFrom(undefined).rows),
      keywords: words(made.rows),
      chromium: missing("chromium"),
      firefox: missing("firefox"),
      webkit: missing("webkit"),
    }).toEqual({
      draftKeys: 525,
      keys: 424,
      draftKeywords: 3294,
      keywords: 2496,
      chromium: { keys: 11, keywords: 205 },
      firefox: { keys: 82, keywords: 466 },
      webkit: { keys: 49, keywords: 310 },
    });
  });

  it("names in a key's documentation the engines that read it, where not every one does", () => {
    expect(made.text).toContain("  /** Chromium alone reads the property. */\n  readonly overlay:");
    expect(made.text).toMatch(/\/\*\* Firefox and WebKit alone read `[a-z-]+`/);
  });

  it("refuses by name a longhand of the data that no engine reads", () => {
    expect(drawn("blockStepSize", "10px")).toBe(
      `REFUSED Look.make: the key "blockStepSize" is not taken. No browser reads it: ${answers?.versions ?? ""} were asked.`,
    );
    expect(longhand("blockStepSize")).toBeUndefined();
  });

  it("refuses a keyword of the data that no engine reads, and says so", () => {
    expect(drawn("textAlign", "justify-all")).toBe(
      `REFUSED textAlign: "justify-all" is not taken. A specification gives the keyword, and no browser reads it: ${answers?.versions ?? ""} were asked. It takes "start", "end", "center", "justify", "match-parent", "-moz-center", "-webkit-center", "-webkit-match-parent".`,
    );
    expect(drawn("strokeWidth", "thin")).toContain("no browser reads it");
  });

  it("takes the name the engines read where a property has two: fontStretch", () => {
    expect(drawn("fontStretch", "condensed")).toContain("font-stretch:condensed");
    expect(drawn("fontWidth", "condensed")).toBe(
      'REFUSED Look.make: the key "fontWidth" is not taken. Write fontStretch.',
    );
  });

  it("writes the prefixed name before a property where an engine reads that one alone", () => {
    expect(made.twins).toMatchObject({ "text-size-adjust": "-webkit-text-size-adjust" });
    expect(drawn("textSizeAdjust", "none")).toContain(
      "{-webkit-text-size-adjust:none;text-size-adjust:none}",
    );
  });
});

// A part of a grammar no look writes is a gap only where an engine reads it. Each is asked of
// the engines by a text that stands for it (`untypedSamples`).
describe("the parts of a grammar that are untyped", () => {
  const parts = made.rows.flatMap((row) =>
    row.untyped.map((part) => ({
      key: row.name,
      part,
      engines: (answers?.yes(untypedId(row, part)) ?? []).join(" "),
    })),
  );

  it("each has a text the engines were asked", () => {
    expect(parts.filter(({ part }) => untypedSamples[part] === undefined)).toEqual([]);
  });

  it("are read by no engine, but for three that are gaps", () => {
    expect(parts.filter(({ engines }) => engines === "").map(({ key }) => key)).toEqual([
      "borderBlockEndColor",
      "borderBlockStartColor",
      "borderInlineEndColor",
      "borderInlineStartColor",
      "content",
      "fill",
      "float",
      "float",
      "outlineColor",
      "position",
      "stroke",
      "timelineTriggerSource",
    ]);
    expect(
      parts.filter(({ engines }) => engines !== "").map(({ key, engines }) => `${key}: ${engines}`),
    ).toEqual([
      "animationTrigger: chromium webkit",
      "linkParameters: webkit",
      "mathDepth: chromium firefox webkit",
    ]);
  });

  it("takes a range of a trigger's timeline as an animation's", () => {
    expect(drawn("timelineTriggerActiveRangeStart", Css.range("entry", "25%"))).toContain(
      "timeline-trigger-active-range-start:entry 25%",
    );
    expect(drawn("timelineTriggerActiveRangeStart", "auto")).toContain(":auto");
  });
});

// A key is one property: no other key's property sets it or resets it, so the order of two
// rules never decides between two keys of a look. The engines say what a property sets.
describe("one property, one key", () => {
  const cssOf = new Map(made.rows.map((row) => [row.css, row.name]));

  it("has no key whose property an engine reads as a shorthand of another key's", () => {
    const pairs = made.rows.flatMap((row) =>
      (answers?.file.sets[row.css] ?? [])
        .filter((longhand_) => longhand_ !== row.css && cssOf.has(longhand_))
        .map((longhand_) => `${row.name} sets ${cssOf.get(longhand_) ?? ""}`),
    );

    // One exception, by hand (`whole` in scripts/by-hand.ts): Firefox alone expands
    // `vertical-align`, and the key takes what every engine reads under it, which in Firefox
    // sets the three to what they start as.
    expect(pairs).toEqual([
      "verticalAlign sets alignmentBaseline",
      "verticalAlign sets baselineShift",
      "verticalAlign sets baselineSource",
    ]);
    expect(answers?.yes("p|verticalAlign")).toHaveLength(3);
    expect(made.rows.find((row) => row.name === "verticalAlign")?.some).toBeUndefined();
  });

  it("refuses the shorthand the data does not call one: textBox", () => {
    expect(answers?.file.sets["text-box"]).toEqual(["text-box-edge", "text-box-trim"]);
    expect(drawn("textBox", "trim-both")).toBe(
      'REFUSED Look.make: the key "textBox" is not taken. Write textBoxEdge, textBoxTrim.',
    );
  });

  it("has a group's longhands as keys, and each in one group", () => {
    const all = Object.values(groups).flatMap((one) => [...one.longhands]);

    expect(all.filter((name) => longhand(name) === undefined)).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
    expect(Object.keys(groups)).toEqual(grouped);
  });

  it("names the pairs the data says one sets the other of: the browser test holds each apart", () => {
    expect(specPairs(made.rows)).toEqual([
      ["text-align", "text-align-last"],
      ["vertical-align", "alignment-baseline"],
      ["vertical-align", "baseline-shift"],
      ["vertical-align", "baseline-source"],
    ]);
  });
});
