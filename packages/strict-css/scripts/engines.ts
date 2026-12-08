// Asks the browser engines what of the property table they read, and writes scripts/engines.json.
//
//   node scripts/engines.ts   asks Chromium, Firefox and WebKit as the pinned Playwright installs them
//
// The W3C's data says what a specification gives a property; an engine says what a page can
// draw with. Each engine is asked for every property name of the data, and for every row of the
// draft table (the table as the data alone gives it): the property, each keyword, values that
// stand for each kind, each sequence and a list. scripts/properties.ts then leaves out what no
// engine reads. Run this, then `node scripts/properties.ts`.
//
// test/properties.test.ts fails when the file was written for other versions of the engines
// than Playwright pins, or for other questions than the draft table asks now.

import type { Answered, Asked } from "./engine-probe.ts";

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import { chromium, firefox, webkit, type BrowserType } from "playwright";

import { declaring } from "../src/internal/emit.ts";
import { untypedSamples } from "./by-hand.ts";
import { probe } from "./engine-probe.ts";
import { questionsOf } from "./engine-values.ts";
import {
  answersFrom,
  engineNames,
  enginesFile,
  pinned,
  type Engine,
  type EngineFile,
} from "./engines-data.ts";
import { generateFrom } from "./properties.ts";

const launchers: Readonly<Record<Engine, BrowserType>> = { chromium, firefox, webkit };

/** Every property name the data has. */
export const namesOf = (): ReadonlyArray<string> => {
  const file = createRequire(import.meta.url).resolve("@webref/css/css.json");

  // SAFETY: the package's own file; the name of a property is all that is read.
  const data = JSON.parse(readFileSync(file, "utf8")) as {
    readonly properties: ReadonlyArray<{ readonly name: string }>;
  };

  return data.properties.map((property) => property.name);
};

/** What the engines are asked of the draft table the answers about the names give. */
export const askedOf = (file: EngineFile): Asked => {
  const made = generateFrom(answersFrom({ ...file, answers: {} }));
  const declared = declaring(made.twins);

  return {
    names: namesOf(),
    questions: made.draft.flatMap((row) => questionsOf(row, declared, untypedSamples)),
  };
};

/** The hash scripts/engines.json holds of what was asked. */
export const hashOf = (asked: Asked): string =>
  createHash("sha256").update(JSON.stringify(asked)).digest("hex");

// The engines that said yes, as the file has them: left out where every one did.
const said = (
  answers: Readonly<Record<Engine, ReadonlySet<string>>>,
  all: ReadonlyArray<string>,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    all.flatMap((item) => {
      const engines = engineNames.filter((engine) => answers[engine].has(item));

      return engines.length === engineNames.length ? [] : [[item, engines.join(" ")]];
    }),
  );

const each = <T>(of: (engine: Engine) => T): Readonly<Record<Engine, T>> => ({
  chromium: of("chromium"),
  firefox: of("firefox"),
  webkit: of("webkit"),
});

const main = async (): Promise<void> => {
  const versions = pinned();
  const ask: Record<string, (asked: Asked) => Promise<Answered>> = {};
  const closing: Array<() => Promise<void>> = [];

  for (const engine of engineNames) {
    const browser = await launchers[engine].launch();

    if (browser.version() !== versions[engine]) {
      throw new Error(
        `${engine} is ${browser.version()} and Playwright pins ${versions[engine]}: run pnpm exec playwright install`,
      );
    }

    const page = await browser.newPage();

    ask[engine] = (asked) => page.evaluate(probe, asked);
    closing.push(() => browser.close());
  }

  const answer = async (asked: Asked): Promise<Readonly<Record<Engine, Answered>>> => {
    const [a, b, c] = await Promise.all(
      engineNames.map((engine) => {
        const asker = ask[engine];

        if (asker === undefined) throw new Error(`${engine} was not started`);

        return asker(asked);
      }),
    );

    if (a === undefined || b === undefined || c === undefined) throw new Error("no answer");

    return { chromium: a, firefox: b, webkit: c };
  };

  // The names first: which of two names of one property is the key depends on them, and the
  // draft table is asked about under the names it then has.
  const names = namesOf();
  const first = await answer({ names, questions: [] });
  const reads = each((engine) => new Set(first[engine].names));

  const sets: Record<string, ReadonlyArray<string>> = {};
  const beyond: Record<string, Array<Engine>> = {};

  for (const engine of engineNames) {
    for (const [name, longhands] of Object.entries(first[engine].sets)) {
      sets[name] = [...new Set([...(sets[name] ?? []), ...longhands])].sort();
    }

    for (const name of first[engine].beyond) beyond[name] = [...(beyond[name] ?? []), engine];
  }

  const draft: EngineFile = {
    engines: versions,
    asked: "",
    properties: said(reads, names),
    answers: {},
    sets,
    beyond: Object.fromEntries(
      Object.keys(beyond)
        .sort()
        .map((name) => [name, (beyond[name] ?? []).join(" ")]),
    ),
    lies: { chromium: 0, firefox: 0, webkit: 0 },
  };

  const asked = askedOf(draft);
  const second = await answer(asked);
  const ids = [...new Set(asked.questions.map((question) => question.id))];

  const file: EngineFile = {
    ...draft,
    asked: hashOf(asked),
    answers: said(
      each((engine) => new Set(second[engine].ids)),
      ids,
    ),
    lies: each((engine) => second[engine].lies.length),
  };

  writeFileSync(enginesFile, `${JSON.stringify(file, null, 1)}\n`);

  await Promise.all(closing.map((close) => close()));
};

if (process.argv[1] === import.meta.filename) await main();
