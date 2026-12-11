// The inventory of what CSS has beside its properties (scripts/inventory.ts) against the W3C's
// data, the package's modules and the engines' answers (scripts/engines.json).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

import { named as computed, unreached } from "../scripts/engine-functions.ts";
import { beyondData, mediaValues, queryForms } from "../scripts/engine-inventory.ts";
import answers from "../scripts/engines.json" with { type: "json" };
import { functionsTriedOf } from "../scripts/engines.ts";
import { inventory, type Entry } from "../scripts/inventory.ts";
import * as Cond from "../src/Cond.ts";
import * as CounterStyle from "../src/CounterStyle.ts";
import * as Css from "../src/Css.ts";
import * as CustomFunction from "../src/CustomFunction.ts";
import * as FontFace from "../src/FontFace.ts";
import * as FontFeatures from "../src/FontFeatures.ts";
import * as FontPalette from "../src/FontPalette.ts";
import * as Highlight from "../src/Highlight.ts";
import { fontFormats, fontTechs, scrollStates } from "../src/internal/cond.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Page from "../src/Page.ts";
import * as PositionTry from "../src/PositionTry.ts";
import * as ShadowPart from "../src/ShadowPart.ts";
import * as Token from "../src/Token.ts";
import * as ViewTransition from "../src/ViewTransition.ts";

interface Data {
  readonly atrules: ReadonlyArray<{
    readonly name: string;
    readonly descriptors?: ReadonlyArray<{ readonly name: string }>;
  }>;
  readonly selectors: ReadonlyArray<{ readonly name: string }>;
  readonly functions: ReadonlyArray<{ readonly name: string }>;
}

// SAFETY: the package's own file; names are all that is read.
const data = JSON.parse(
  readFileSync(createRequire(import.meta.url).resolve("@webref/css/css.json"), "utf8"),
) as Data;

const featuresOf = (rule: string): ReadonlyArray<string> =>
  (data.atrules.find((one) => one.name === rule)?.descriptors ?? []).map((one) => one.name);

// By the kind of name, the names the data has.
const names = {
  atrule: data.atrules.map((one) => one.name),
  selector: data.selectors.map((one) => one.name),
  // A feature the engines read and the data lacks is asked by its name too.
  media: [...featuresOf("@media"), ...beyondData.media],
  // Each value of a feature of keywords, as `feature:value`.
  value: Object.entries(mediaValues).flatMap(([feature, values]) =>
    values.map((value) => `${feature}:${value}`),
  ),
  container: featuresOf("@container"),
  function: data.functions.map((one) => one.name),
  descriptor: data.atrules
    .filter((one) => one.name !== "@media" && one.name !== "@container")
    .flatMap((one) => (one.descriptors ?? []).map((each) => `${one.name}/${each.name}`)),
};

// The members each module exports, by the module's name.
const modules = new Map(
  Object.entries({
    Cond,
    CounterStyle,
    Css,
    CustomFunction,
    FontFace,
    FontFeatures,
    FontPalette,
    Highlight,
    Look,
    Motion,
    Page,
    PositionTry,
    ShadowPart,
    Token,
    ViewTransition,
  }).map(([name, module]) => [name, new Set(Object.keys(module))]),
);

const all = Object.entries(inventory).flatMap(([kind, entries]) =>
  entries.map(([name, entry]) => ({ kind, name, entry })),
);

const isBy = (entry: Entry): entry is { readonly by: string } => "by" in entry;

const measured: Readonly<Record<string, string>> = answers.inventory;

const forms: Readonly<Record<string, string>> = answers.descriptors;

const functions: Readonly<Record<string, { readonly reads: string; readonly computes: string }>> =
  answers.functions;

// The engines that read a name, of the kinds the engines were asked about by name: every one
// where the file has no entry. A function's entry lists them all.
const readers = (kind: string, name: string): number => {
  const engines = kind === "function" ? functions[name]?.reads : measured[`${kind}|${name}`];

  return engines === undefined ? 3 : engines === "" ? 0 : engines.split(" ").length;
};

// The selectors of a page are asked of `@page`, not of `CSS.supports`.
const pageSelectors = [":first", ":left", ":right", ":blank"];

describe("the inventory of CSS beside its properties", () => {
  it("has an entry for each name of the data, and none it lacks", () => {
    for (const [kind, held] of Object.entries(names)) {
      const entries = new Map(inventory[kind]);

      expect(held.filter((name) => !entries.has(name))).toEqual([]);
      expect([...entries.keys()].filter((name) => !held.includes(name))).toEqual([]);
    }
  });

  it("names constructors the package exports", () => {
    const missing = all.flatMap(({ name, entry }) =>
      isBy(entry)
        ? [...entry.by.matchAll(/\b([A-Z][A-Za-z]+)\.([a-z][A-Za-z]*)\b/g)].flatMap(
            ([written = "", module = "", member = ""]) =>
              modules.get(module)?.has(member) === true ? [] : [`${name}: ${written}`],
          )
        : [],
    );

    expect(missing).toEqual([]);
    expect(all.filter(({ entry }) => isBy(entry) && !/[A-Z]\w*\.\w/.test(entry.by))).toEqual([]);
  });

  it("says no engine reads a name exactly where none does", () => {
    const asked = all.filter(({ kind }) =>
      ["atrule", "selector", "media", "value", "container", "function"].includes(kind),
    );

    const said = (entry: Entry): boolean => !isBy(entry) && entry.excluded === "no engine reads it";

    expect(
      asked
        .filter(({ kind, name }) => !(kind === "selector" && pageSelectors.includes(name)))
        .filter(({ kind, name, entry }) => said(entry) !== (readers(kind, name) === 0))
        .map(({ kind, name }) => `${kind} ${name}`),
    ).toEqual([]);
  });

  it("writes nothing no engine reads", () => {
    const unread = all.filter(({ kind, name, entry }) => {
      if (!isBy(entry)) return false;

      if (kind === "selector" && pageSelectors.includes(name)) {
        return forms[`@page|selector|${name}`] === "";
      }

      return (
        ["atrule", "selector", "media", "value", "container", "function"].includes(kind) &&
        readers(kind, name) === 0
      );
    });

    expect(unread.map(({ kind, name }) => `${kind} ${name}`)).toEqual([]);
  });

  it("says no engine reads a descriptor where none keeps any form of it", () => {
    const dropped = all.filter(
      ({ kind, entry }) =>
        kind === "descriptor" && !isBy(entry) && entry.excluded === "no engine reads it",
    );

    expect(dropped.length).toBeGreaterThan(5);

    for (const { name } of dropped) {
      const [rule = "", descriptor = ""] = name.split("/");
      const asked = Object.entries(forms).filter(([id]) => id.startsWith(`${rule}|${descriptor}|`));

      expect(asked.length, name).toBeGreaterThan(0);
      expect(
        asked.filter(([, engines]) => engines !== ""),
        name,
      ).toEqual([]);
    }
  });

  it("asked the engines of every function, under the properties its grammar or its sample gives", () => {
    const tried = Object.fromEntries(
      Object.entries(answers.functions).map(([name, answer]) => [name, answer.tried]),
    );

    expect(Object.keys(tried)).toEqual([...new Set(names.function)].sort());
    expect(tried).toEqual(functionsTriedOf(answers));
    expect(
      Object.entries(tried)
        .filter(([, texts]) => Object.values(texts).flat().length === 0)
        .map(([name]) => name),
    ).toEqual([]);
  });

  it("leaves nothing unasked of the engines", () => {
    expect(all.filter(({ entry }) => !isBy(entry) && entry.excluded.includes("not asked"))).toEqual(
      [],
    );
  });

  // A function is admitted by what an engine reads: one it reads and computes nowhere is one the
  // next stage looks at before it writes it.
  it("finds every function an engine computes read by that engine", () => {
    expect(
      Object.entries(functions)
        .filter(([, answer]) =>
          answer.computes.split(" ").some((engine) => !answer.reads.split(" ").includes(engine)),
        )
        .map(([name]) => name),
    ).toEqual([]);
  });

  // The selectors and rules written from what the engines compute: each was asked whether it
  // computes, or the step says why no page it makes reaches it.
  it("asked whether each selector and rule written from the step computes, or says why not", () => {
    const entries = new Map(all.map(({ kind, name, entry }) => [`${kind}|${name}`, entry]));
    const asked = computed.map((one) => one.id);

    expect(Object.keys(answers.computes).sort()).toEqual([...asked].sort());
    expect(
      [...asked, ...Object.keys(unreached)].filter((id) => {
        const entry = entries.get(id);

        return (
          entry === undefined || (!isBy(entry) && !entry.excluded.startsWith("a second spelling"))
        );
      }),
    ).toEqual([]);
    expect(all.filter(({ entry }) => !isBy(entry) && entry.excluded.startsWith("not yet"))).toEqual(
      [],
    );
  });

  it("finds each selector and at-rule an engine computes read by that engine", () => {
    const computes: Readonly<Record<string, string>> = answers.computes;

    expect(
      Object.entries(computes)
        .filter(([id]) => !id.startsWith("descriptor|"))
        .filter(([id, engines]) => {
          // A name the file has no entry for is read by every engine.
          const read = (measured[id] ?? "chromium firefox webkit").split(" ");

          return engines
            .split(" ")
            .filter((engine) => engine !== "")
            .some((engine) => !read.includes(engine));
        })
        .map(([id]) => id),
    ).toEqual([]);
  });

  // The forms of a query beyond the data's names: what `Cond` takes of each is what an engine
  // reads, and no more.
  it("takes the technologies, formats and scroll states an engine reads, and no others", () => {
    const read = queryForms.filter((form) => readers("query", form) > 0);

    expect(queryForms.length).toBeGreaterThan(30);
    expect(
      [
        ...fontTechs.map((tech) => `font-tech(${tech})`),
        ...fontFormats.map((format) => `font-format(${format})`),
        ...Object.entries(scrollStates).flatMap(([feature, values]) =>
          values.map((value) => `scroll-state(${feature}:${value})`),
        ),
      ].sort(),
    ).toEqual([...read].sort());
  });

  it("is counted: what is written and what is left out, by why", () => {
    const counts = Object.fromEntries(
      Object.entries(inventory).map(([kind, entries]) => {
        const values = entries.map(([, entry]) => entry);

        return [
          kind,
          {
            written: values.filter((entry) => isBy(entry)).length,
            unread: values.filter(
              (entry) => !isBy(entry) && entry.excluded === "no engine reads it",
            ).length,
            notYet: values.filter(
              (entry) => !isBy(entry) && entry.excluded.startsWith("not yet expressible"),
            ).length,
            otherwise: values.filter(
              (entry) =>
                !isBy(entry) &&
                entry.excluded !== "no engine reads it" &&
                !entry.excluded.startsWith("not yet expressible"),
            ).length,
          },
        ];
      }),
    );

    expect(counts).toEqual({
      atrule: { written: 37, unread: 15, notYet: 0, otherwise: 4 },
      selector: { written: 110, unread: 37, notYet: 0, otherwise: 15 },
      media: { written: 31, unread: 10, notYet: 0, otherwise: 5 },
      value: { written: 52, unread: 0, notYet: 0, otherwise: 1 },
      container: { written: 8, unread: 1, notYet: 0, otherwise: 2 },
      function: { written: 119, unread: 41, notYet: 0, otherwise: 5 },
      descriptor: { written: 36, unread: 14, notYet: 0, otherwise: 0 },
    });
  });
});
