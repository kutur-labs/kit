// Runs in Chromium, Firefox and WebKit: scripts/engines.json against the engine the test runs
// in. Every key, keyword, kind, sequence and list of the committed table is asked of the engine
// again, and so is everything the file says no engine reads. The file is stale for an engine
// that answers otherwise: run `node scripts/engines.ts`, then `node scripts/properties.ts`.
import type { Row } from "../../scripts/properties.ts";

import { beforeAll, describe, expect, it } from "vitest";
import { server } from "vitest/browser";

import {
  answered as functionsAnswered,
  named as computedNamed,
  probeId,
  probesOf,
  type Answered as FunctionsAnswered,
} from "../../scripts/engine-functions.ts";
import { askedOf, read as readNamed } from "../../scripts/engine-inventory.ts";
import { probe, type Question } from "../../scripts/engine-probe.ts";
import { applied, stages } from "../../scripts/engine-pseudo.ts";
import { forms, kept, loaded, sources } from "../../scripts/engine-rules.ts";
import { questionsOf, triedOf } from "../../scripts/engine-values.ts";
import answers from "../../scripts/engines.json" with { type: "json" };
import { inventory } from "../../scripts/inventory.ts";
import { declared } from "../../src/internal/emit.ts";
import { floats, over, pathProblem } from "../../src/internal/path.ts";
import { alone, longhands } from "../../src/internal/properties.ts";
import { kebab, wide } from "../../src/internal/table.ts";
import { webkitGtk } from "./platform.ts";

const engine = server.browser;

// The table was recorded on macOS. Firefox exposes font smoothing only there.
const hasSmoothing = engine !== "firefox" || server.platform === "darwin";

const extraTech = webkitGtk
  ? ["features-graphite", "color-COLRv1", "color-CBDT", "incremental"]
  : [];

// A row as the generator has it, from the committed table: the table's lists and sequences are
// the generator's own, written out as data.
const rows = Object.entries(longhands).map(([name, spec]): Row => {
  const row: Row = {
    name,
    // The stylesheet's writer has the prefixed name of a key that has no other.
    css: kebab(name),
    key: spec.key,
    kinds: spec.kinds,
    words: spec.words,
    frames: spec.frames,
    byHand: [],
    untyped: [],
  };

  // SAFETY: a row and a spec hold one range, one list and the same sequences; the spec's types
  // name a kind where the row's name a text.
  return Object.assign(row, {
    range: spec.range,
    many: spec.many,
    seqs: spec.seqs,
  }) as Row;
});

const says = (held: string | undefined): boolean =>
  held === undefined || held.split(" ").includes(engine);

const asked: ReadonlyArray<Question> = rows.flatMap((row) => questionsOf(row, declared));

// The kinds discovery tries: scripts/engines.ts has the same texts.
const kindTexts = {
  color: ["#102030"],
  length: ["1px"],
  percentage: ["10%"],
  number: ["1"],
  time: ["1s"],
  angle: ["10deg"],
  resolution: ["2dppx"],
};

const answered = probe({
  names: Object.keys(answers.properties),
  questions: asked,
  pool: answers.pool,
  kinds: kindTexts,
});

const read = new Set(answered.ids);

const held: Readonly<Record<string, string>> = answers.answers;

describe(`scripts/engines.json, asked of ${engine} again`, () => {
  it("is asked of one of the three engines", () => {
    expect(["chromium", "firefox", "webkit"]).toContain(engine);
    expect(asked.length).toBeGreaterThan(3000);
  });

  // The questions about a number's sign and a percentage shape a key's range; a list's are
  // asked of the list as the draft table had it. Both are held by the looks drawn below.
  const compared = [...new Set(asked.map((question) => question.id))].filter((id) =>
    /^[pwks]\|/.test(id),
  );

  it("reads every key, keyword, kind and sequence the file says this engine reads, and no other", () => {
    expect(
      compared.filter(
        (id) =>
          (says(held[id]) && (hasSmoothing || id.split("|")[1] !== "fontSmoothing")) !==
          read.has(id),
      ),
    ).toEqual(
      webkitGtk
        ? [
            "p|dynamicRangeLimit",
            "w|dynamicRangeLimit|standard",
            "w|dynamicRangeLimit|no-limit",
            "p|fontVariantEmoji",
            "w|fontVariantEmoji|normal",
            "w|fontVariantEmoji|text",
            "w|fontVariantEmoji|emoji",
            "w|fontVariantEmoji|unicode",
            "w|textTransform|math-auto",
          ]
        : [],
    );
  });

  it("reads no property the file says this engine does not, and each it says it does", () => {
    const names: Readonly<Record<string, string>> = answers.properties;

    expect(
      Object.keys(names).filter((name) => says(names[name]) !== answered.names.includes(name)),
    ).toEqual(webkitGtk ? ["dynamic-range-limit", "font-variant-emoji"] : []);
  });

  it("reads none of the keywords the table left out for every engine", () => {
    const dropped = Object.entries(longhands).flatMap(([name, spec]) =>
      (spec.unread ?? []).map((word): Question => ({
        id: `${name}: ${word}`,
        declarations: declared(kebab(name), word),
      })),
    );

    expect(dropped.length).toBeGreaterThan(100);
    expect(probe({ names: [], questions: dropped }).ids).toEqual([]);
  });

  it("was never told otherwise by CSS.supports", () => {
    expect(answered.lies).toEqual([]);
  });
});

// The pairs of keys of which the data says one property sets the other: test/properties.test.ts
// pins the list. An engine that read the first as a shorthand would drop the second here.
describe("two keys a specification calls a shorthand and its longhand", () => {
  // Firefox alone expands `vertical-align`; what the key takes there (what every engine reads)
  // sets the three baseline properties to what they start as.
  it.skipIf(engine === "firefox")(
    "vertical-align leaves the three baseline properties as they were set",
    () => {
      const style = document.createElement("div").style;

      style.cssText = "alignment-baseline:central;baseline-shift:sub;vertical-align:middle";

      expect(style.getPropertyValue("alignment-baseline")).toBe("central");
      expect(style.getPropertyValue("baseline-shift")).toBe("sub");
      expect(style.getPropertyValue("vertical-align")).toBe("middle");
    },
  );

  it.each([["text-align", "text-align-last"]])("%s leaves %s as it was set", (first, second) => {
    const style = document.createElement("div").style;

    style.cssText = `${second}:center;${first}:left`;

    expect(style.getPropertyValue(second)).toBe("center");
    expect(style.getPropertyValue(first)).toBe("left");
  });
});

// Discovery, again: what this engine keeps of the pool under each key's property is in the
// table. A keyword the table lacks here is one an engine reads and a look refuses, other than a
// physical one the table refuses for the flow-relative keyword it names (`physical`).
describe(`what ${engine} reads that nobody told the table`, () => {
  // By hand, in scripts/by-hand.ts: `vertical-align` takes what every engine reads under it.
  const strict = ["verticalAlign"];

  const foundOf = (name: string) => {
    const property = kebab(name);

    return answered.found[alone[property] ?? property];
  };

  it("was asked with the pool the file holds", () => {
    expect(answers.pool.length).toBeGreaterThan(2500);
    expect(Object.keys(answered.found).length).toBeGreaterThan(400);
  });

  it("is in the table: every keyword of the pool this engine keeps under a key", () => {
    const lacking = Object.entries(longhands).flatMap(([name, spec]) =>
      strict.includes(name)
        ? []
        : (foundOf(name)?.words ?? [])
            .filter(
              (word) =>
                !wide.includes(word) &&
                !spec.words.includes(word) &&
                !Object.hasOwn(spec.physical ?? {}, word),
            )
            .map((word) => `${name}: ${word}`),
    );

    // `line-clamp` takes a count of lines, by hand too: WebKit alone reads `auto`, by the height.
    expect(lacking).toEqual(engine === "webkit" ? ["lineClamp: auto"] : []);
  });

  it("reads the flow-relative keyword of each physical one the table refuses", () => {
    const unread = Object.entries(longhands).flatMap(([name, spec]) =>
      Object.entries(spec.physical ?? {}).flatMap(([word, flow]) => {
        const property = alone[kebab(name)] ?? kebab(name);

        return CSS.supports(property, word) && !CSS.supports(property, flow)
          ? [`${name}: ${flow}`]
          : [];
      }),
    );

    expect(unread).toEqual([]);
  });

  it("is in the table: every kind written as text this engine keeps under a key", () => {
    const lacking = Object.entries(longhands).flatMap(([name, spec]) => {
      const kinds: ReadonlyArray<string> = spec.kinds;

      return strict.includes(name)
        ? []
        : (foundOf(name)?.kinds ?? [])
            .filter(
              (kind) =>
                !kinds.includes(kind) &&
                // A length is written as a percentage where the engine reads one.
                !(kind === "percentage" && kinds.includes("length")),
            )
            .map((kind) => `${name}: ${kind}`);
    });

    expect(lacking).toEqual([]);
  });

  it("reads the keywords every property takes", () => {
    const style = document.createElement("div").style;

    expect(
      wide.filter((word) => {
        style.cssText = `color:${word}`;

        return style.cssText === "";
      }),
    ).toEqual([]);
  });
});

// The pseudo-elements, again: the keys a declaration of which changes the style this engine
// computes for each, against the file.
describe(`what ${engine} applies to a pseudo-element`, () => {
  const sets: Readonly<Record<string, ReadonlyArray<string>>> = answers.sets;
  const changedKeys = webkitGtk ? ["dynamicRangeLimit", "fontVariantEmoji"] : [];

  const changedPseudos = new Set([
    "::before",
    "::after",
    "::placeholder",
    "::backdrop",
    "::first-line",
    "::first-letter",
    "::file-selector-button",
    "::details-content",
    "::checkmark",
    "::picker-icon",
    "::picker(select)",
    "::field-content",
    "::part()",
    "::scrollbar",
  ]);

  const drawn = applied({ stages, keys: triedOf(rows, declared, alone, sets) });

  const held = (record: Readonly<Record<string, string>>, key: string): boolean =>
    says(record[key]) && (hasSmoothing || key !== "fontSmoothing");

  it("measures a plain element as the file says", () => {
    const plain: Readonly<Record<string, string>> = answers.plain;

    expect(
      rows
        .filter((row) => held(plain, row.name) !== drawn.plain.includes(row.name))
        .map((row) => row.name),
    ).toEqual(changedKeys);
  });

  it("reads the pseudo-elements the file says", () => {
    const read: Readonly<Record<string, string>> = answers.pseudoReads;

    expect(
      stages
        .filter((stage) => says(read[stage.pseudo]) !== drawn.reads.includes(stage.pseudo))
        .map((stage) => stage.pseudo),
    ).toEqual([]);
  });

  // On a line's pseudo-elements and a control's parts the engine step also drew each key
  // (scripts/engine-drawn.ts): one computed and not drawn is in `undrawn` and out of `applies`,
  // and one drawn and not computed is in `uncomputed` and in `applies`.
  it.each(stages.map((stage) => stage.pseudo))("applies to %s the keys the file says", (pseudo) => {
    const all: Readonly<Record<string, Readonly<Record<string, string>>>> = answers.applies;
    const unseen: Readonly<Record<string, Readonly<Record<string, string>>>> = answers.undrawn;

    const uncomputed: Readonly<Record<string, Readonly<Record<string, string>>>> =
      answers.uncomputed;

    const record = all[pseudo] ?? {};
    const now = drawn.applies[pseudo] ?? [];

    const listed = (by: Readonly<Record<string, Readonly<Record<string, string>>>>, key: string) =>
      by[pseudo]?.[key]?.split(" ").includes(engine) ?? false;

    const computed = (key: string): boolean =>
      (held(record, key) && !listed(uncomputed, key)) || listed(unseen, key);

    expect(
      rows.filter((row) => computed(row.name) !== now.includes(row.name)).map((row) => row.name),
    ).toEqual(
      changedPseudos.has(pseudo)
        ? // WebKit applies `dynamic-range-limit` to no line, so its absence differs nowhere there.
          changedKeys.filter((key) => !pseudo.startsWith("::first-") || key !== "dynamicRangeLimit")
        : [],
    );
  });
});

// `Css.path` reads the grammar every engine reads, where the engine reads `d` at all.
describe("the data of a path, by the engine", () => {
  const style = document.createElement("div").style;

  const reads = (data: string): boolean => {
    style.cssText = `d:path("${data}")`;

    return style.cssText !== "";
  };

  it.runIf(reads("M0 0"))("is a path to Css.path where it is one to the engine", () => {
    const cases = [
      "M0 0L1 1z",
      "M0 0 a1 1 0 011 1",
      "M.5.5-1-1",
      "M0 0 1 1 2 2Z M1,1",
      "m1e2-1E-1h3v-4q1 1 2 2t3,3s1 1 2 2",
      "M",
      "M 0",
      "M 0 0 L",
      "M0,0 a1 1 0 2 0 1 1",
      "M1-1.5.5e1",
      "M0 0 C1 1 2 2 3 3 4 4",
      "M0 0 banana",
      "M0 0,L1 1",
      "M0 0 L1 1,",
      "L 1 1",
      "M0 0Z1 1",
      "M0 0 L 1 1 Z Z",
      "M+1+1",
      "M1 1e",
      "M 1 .",
      "M0 0A1 1 0 0 0 1",
      "M0 0  \tL1 1",
      "M0 0L1 1 z ",
      "M0 0 H1 2 3",
      "M0 0 V-1",
      "M0 0 T1 1 2 2",
      "M0 0 S1 1 2 2 3",
      "M0 0 Q1 1 2",
      "M1. 2.",
    ];

    const taken = cases.filter((data) => pathProblem(data) === undefined);
    const refused = cases.filter((data) => pathProblem(data) !== undefined);

    // What Css.path takes, the engine reads.
    expect(taken).toHaveLength(12);
    expect(taken.filter((data) => !reads(data))).toEqual([]);

    // And what it refuses, the engine drops, but for what one engine alone lets by: a comma
    // with no number after it in Chromium and WebKit, and an exponent with no digits in Firefox. A path
    // is held to what every engine reads.
    const lenient = new Map([
      ["chromium", ["M0 0,L1 1", "M0 0 L1 1,"]],
      ["firefox", ["M1 1e"]],
      ["webkit", ["M0 0,L1 1", "M0 0 L1 1,"]],
    ]);

    expect(refused.filter((data) => reads(data))).toEqual(lenient.get(engine) ?? []);
  });
});

// The numbers of a path at the edges of a float and of a double: the parse src/internal/path.ts
// follows for Chromium and WebKit, and the rule the types hold for Firefox.
describe("a number of a path, by the engine", () => {
  const style = document.createElement("div").style;

  const keeps = (number: string): boolean => {
    style.cssText = "";
    style.setProperty("clip-path", `path("M0 0 L${number} 0")`);

    return style.length > 0;
  };

  const digits = "34028234663852885981170418348451692544";

  const numbers = [
    "1e38",
    "3.4028234663852886e38",
    "3.4028235e38",
    "3.40282356e38",
    "3.4028235677973367e38",
    "-3.4028236e38",
    "3.4028234663852886e+38",
    "1e39",
    "0.001e39",
    "1e-39",
    "1e-400",
    "340282300000000000000000000000000000000",
    "340282340000000000000000000000000000000",
    `${digits}0`,
    "3402823466385.2885981170e26",
    "3402823466385.288598117041834e26",
    "0000000000000000000000000000000000000000001",
    "1e308",
    "9.99e307",
    "1.7976931348623157e308",
    "1e309",
    ...Array.from({ length: 30 }, (_, index) => `${digits.slice(0, index + 8)}e${38 - index - 7}`),
    ...Array.from(
      { length: 30 },
      (_, index) => `${digits.slice(0, 2 + index)}.${digits.slice(2 + index)}e${36 - index}`,
    ),
  ];

  it.runIf(engine !== "firefox")("keeps a number where its parse in floats does", () => {
    expect(
      numbers.filter(
        (number) => keeps(number) !== floats(number, engine === "webkit" && !webkitGtk),
      ),
    ).toEqual([]);
  });

  it.runIf(engine === "firefox")("keeps every number the types take", () => {
    expect(numbers.filter((number) => !over(number.replace(/^-/, "")) && !keeps(number))).toEqual(
      [],
    );
    expect(keeps("1e309")).toBe(false);
  });
});

// The at-rules: each form of scripts/engine-rules.ts, asked of this engine again. The options of
// the rule modules are held to these answers in test/rules-engines.test.ts.
describe(`what ${engine} keeps of an at-rule`, () => {
  const descriptors: Readonly<Record<string, string>> = answers.descriptors;
  const keeps = new Set(kept(forms));

  it("is asked every form the file has an answer for", () => {
    const ids = new Set([...forms, ...sources].map((form) => form.id));

    expect(forms.length).toBeGreaterThan(250);
    expect(Object.keys(descriptors).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("keeps every form the file says this engine keeps, and no other", () => {
    expect(forms.filter((form) => says(descriptors[form.id]) !== keeps.has(form.id))).toEqual([]);
  });

  // A source is asked by loading it: the engine asks for the file of each it reads.
  it("asks for the file of every source the file says this engine loads, and no other", async () => {
    const loads = new Set(await loaded(sources));

    expect(sources.length).toBeGreaterThan(20);
    expect(loads.size).toBeGreaterThan(10);
    expect(
      sources
        .filter((form) => says(descriptors[form.id]) !== loads.has(form.id))
        .map((form) => form.id),
    ).toEqual(extraTech.map((tech) => `@font-face|src|tech(${tech})`));
  });
});

// What is no property: the at-rules, selectors and features of scripts/inventory.ts, asked of this
// engine again.
describe(`what ${engine} reads that is no property`, () => {
  const asked = askedOf({
    atrules: (inventory["atrule"] ?? []).map(([name]) => name),
    selectors: (inventory["selector"] ?? []).map(([name]) => name),
    media: (inventory["media"] ?? []).map(([name]) => name),
    container: (inventory["container"] ?? []).map(([name]) => name),
  });

  const reads = new Set(readNamed(asked));
  const held: Readonly<Record<string, string>> = answers.inventory;

  it("reads what the file says this engine reads, and nothing else", () => {
    expect(asked.length).toBeGreaterThan(250);
    expect(
      asked.map((one) => `${one.kind}|${one.id}`).filter((id) => says(held[id]) !== reads.has(id)),
    ).toEqual(
      webkitGtk
        ? [
            "selector|:picture-in-picture",
            "value|display-mode:picture-in-picture",
            ...extraTech.map((tech) => `query|font-tech(${tech})`),
          ]
        : [],
    );
  });
});

// The functions of the data, each text under each property the file says it was tried under,
// and the selectors and rules not yet expressible: asked of this engine again.
describe(`what ${engine} reads and computes of a function`, () => {
  const functions: Readonly<
    Record<
      string,
      {
        readonly tried: Readonly<Record<string, ReadonlyArray<string>>>;
        readonly reads: string;
        readonly computes: string;
        readonly takes: Readonly<Record<string, Readonly<Record<string, string>>>>;
      }
    >
  > = answers.functions;

  const computes: Readonly<Record<string, string>> = answers.computes;

  const probes = probesOf(
    Object.fromEntries(Object.entries(functions).map(([name, answer]) => [name, answer.tried])),
  );

  // Each list of engines is written out: an empty one is none.
  const lists = (engines: string | undefined, name?: string): boolean =>
    engines?.split(" ").includes(webkitGtk && name === "paint()" ? "chromium" : engine) ?? false;

  let now: FunctionsAnswered = { reads: [], computes: [], named: [] };

  beforeAll(async () => {
    now = await functionsAnswered({ probes, named: computedNamed });
  });

  it("reads each text under each property the file says this engine reads it under, and no other", () => {
    const reads = new Set(now.reads);

    expect(probes.length).toBeGreaterThan(1000);
    expect(
      probes
        .filter(
          (probe) =>
            lists(functions[probe.name]?.takes[probe.text]?.[probe.property], probe.name) !==
            reads.has(probeId(probe)),
        )
        .map((probe) => probeId(probe)),
    ).toEqual([]);
  });

  it("computes each function the file says this engine computes, and no other", () => {
    const changed = new Set(now.computes);

    expect(
      Object.entries(functions)
        .filter(
          ([name, answer]) =>
            lists(answer.computes, name) !==
            probes.some((probe) => probe.name === name && changed.has(probeId(probe))),
        )
        .map(([name]) => name),
    ).toEqual([]);
  });

  it("computes each selector and rule the file says this engine computes, and no other", () => {
    expect(
      computedNamed
        .filter((one) => lists(computes[one.id]) !== now.named.includes(one.id))
        .map((one) => one.id),
    ).toEqual([]);
  });
});
