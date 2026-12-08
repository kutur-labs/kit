// Runs in Chromium, Firefox and WebKit: scripts/engines.json against the engine the test runs
// in. Every key, keyword, kind, sequence and list of the committed table is asked of the engine
// again, and so is everything the file says no engine reads. The file is stale for an engine
// that answers otherwise: run `node scripts/engines.ts`, then `node scripts/properties.ts`.
import type { Row } from "../../scripts/properties.ts";

import { describe, expect, it } from "vitest";
import { server } from "vitest/browser";

import { probe, type Question } from "../../scripts/engine-probe.ts";
import { questionsOf } from "../../scripts/engine-values.ts";
import answers from "../../scripts/engines.json" with { type: "json" };
import { declared } from "../../src/internal/emit.ts";
import { longhands } from "../../src/internal/properties.ts";
import { kebab } from "../../src/internal/table.ts";

const engine = server.browser;

// The properties the table has no row for under the data's name: the two a look sets by one
// key, which the stylesheet writes under prefixed names.
const added = ["fontSmoothing", "lineClamp"];

// A row as the generator has it, from the committed table: the table's lists and sequences are
// the generator's own, written out as data.
const rows = Object.entries(longhands).map(([name, spec]): Row => {
  const row: Row = {
    name,
    css: added.includes(name) ? "" : kebab(name),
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

const answered = probe({ names: Object.keys(answers.properties), questions: asked });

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
    expect(compared.filter((id) => says(held[id]) !== read.has(id))).toEqual([]);
  });

  it("reads no property the file says this engine does not, and each it says it does", () => {
    const names: Readonly<Record<string, string>> = answers.properties;

    expect(
      Object.keys(names).filter((name) => says(names[name]) !== answered.names.includes(name)),
    ).toEqual([]);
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
  it.each([["text-align", "text-align-last"]])("%s leaves %s as it was set", (first, second) => {
    const style = document.createElement("div").style;

    style.cssText = `${second}:center;${first}:left`;

    expect(style.getPropertyValue(second)).toBe("center");
    expect(style.getPropertyValue(first)).toBe("left");
  });
});
