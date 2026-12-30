// Asks the browser engines what of the property table they read, and writes scripts/engines.json.
//
//   node scripts/engines.ts           asks Chromium, Firefox and WebKit as the pinned Playwright installs them
//   node scripts/engines.ts --rules   asks them of what is no property alone: the at-rules'
//                                     descriptors, selectors and features (scripts/engine-rules.ts,
//                                     scripts/engine-inventory.ts)
//   node scripts/engines.ts --pseudo  asks them of the pseudo-elements alone
//                                     (scripts/engine-pseudo.ts)
//   node scripts/engines.ts --functions
//                                     asks them of the functions alone, and whether the
//                                     selectors and rules written from the step compute
//                                     (scripts/engine-functions.ts)
//
// The W3C's data says what a specification gives a property; an engine says what a page can
// draw with. Each engine is asked for every property name of the data, and for every row of the
// draft table (the table as the data alone gives it): the property, each keyword, values that
// stand for each kind, each sequence and a list. scripts/properties.ts then leaves out what no
// engine reads. Run this, then `node scripts/properties.ts`.
//
// Before that the engines are asked what the data does not know to ask (discovery): each lists
// its properties, and every property is tried with every identifier of the data, with every
// identifier in a value any engine computes, and with a text for each kind written as text. What
// an engine keeps is added to the draft table, and asked about like the rest.
//
// test/properties.test.ts fails when the file was written for other versions of the engines
// than Playwright pins, or for other questions than the draft table asks now.

import type { Answered, Asked } from "./engine-probe.ts";

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from "playwright";

import { declaring } from "../src/internal/emit.ts";
import { engineWords, untypedSamples } from "./by-hand.ts";
import {
  drawnOn,
  drawStages,
  staged,
  type Camera,
  type DrawStage,
  type Drawing,
  type Drawn,
} from "./engine-drawn.ts";
import {
  answered as functionsAnswered,
  named as namedComputed,
  probeId,
  probesOf,
  samples,
  type Answered as FunctionsAnswered,
  type Asked as FunctionsAsked,
  type Probe,
  type Tried,
} from "./engine-functions.ts";
import { askedOf as inventoryAsked, read, type Asked as Named } from "./engine-inventory.ts";
import { probe } from "./engine-probe.ts";
import { applied, stages, type PseudoAnswered, type PseudoAsked } from "./engine-pseudo.ts";
import { forms, kept, loaded, sources, type Form } from "./engine-rules.ts";
import { questionsOf, standing, triedOf, type Standing } from "./engine-values.ts";
import {
  answersFrom,
  engineNames,
  enginesFile,
  pinned,
  type Discovered,
  type Engine,
  type EngineFile,
  type FunctionAnswer,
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

const dataFile = (): string =>
  readFileSync(createRequire(import.meta.url).resolve("@webref/css/css.json"), "utf8");

/**
 * Every identifier of the data: in a grammar, a name or a value of a property, a type, a
 * function, a descriptor or a selector, and the keywords of `engineWords`. Each is a keyword an
 * engine may read somewhere.
 */
export const poolOf = (): ReadonlyArray<string> => {
  const pool = new Set<string>();

  // The three fields that hold CSS, as the file's text has them: a JSON string each.
  for (const [, held = ""] of dataFile().matchAll(
    /"(?:syntax|name|value)":\s*"((?:[^"\\]|\\.)*)"/g,
  )) {
    for (const [word] of held.matchAll(/(?<![<\w'\\-])-?[a-zA-Z][a-zA-Z0-9-]*(?![\w>('-])/g)) {
      pool.add(word.toLowerCase());
    }
  }

  for (const word of engineWords) pool.add(word);

  return [...pool].sort();
};

/** The texts each property is tried with, for the kinds written as text. */
export const kindTexts: Standing = {
  color: standing["color"] ?? [],
  length: ["1px"],
  percentage: standing["percentage"] ?? [],
  number: standing["number"] ?? [],
  time: standing["time"] ?? [],
  angle: standing["angle"] ?? [],
  resolution: standing["resolution"] ?? [],
};

/** The keywords every property takes: no discovery of a key's own. */
export const wide: ReadonlyArray<string> = [
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "revert-rule",
];

// The properties the data names and gives no grammar: the engines say what each takes.
const bareNames = (): ReadonlyArray<string> => {
  // SAFETY: the package's own file; a name and an optional grammar are all that is read.
  const data = JSON.parse(dataFile()) as {
    readonly properties: ReadonlyArray<{ readonly name: string; readonly syntax?: string }>;
  };

  return data.properties.flatMap((property) =>
    property.syntax === undefined ? [property.name] : [],
  );
};

/** What the engines are asked of the draft table the answers about the names give. */
export const askedOf = (file: EngineFile): Asked => {
  const made = generateFrom(answersFrom({ ...file, answers: {} }));
  const declared = declaring(made.twins, made.alone);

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

type ByEngine<T> = Readonly<Record<Engine, T>>;

interface Engines {
  readonly ask: (asked: Asked) => Promise<ByEngine<Answered>>;
  readonly askPseudo: (asked: PseudoAsked) => Promise<ByEngine<PseudoAnswered>>;
  readonly askDrawn: (asked: ByEngine<ReadonlyArray<Drawing>>) => Promise<ByEngine<Drawn>>;
  readonly askRules: (asked: ReadonlyArray<Form>) => Promise<ByEngine<ReadonlyArray<string>>>;
  readonly askSources: (asked: ReadonlyArray<Form>) => Promise<ByEngine<ReadonlyArray<string>>>;
  readonly askNamed: (asked: ReadonlyArray<Named>) => Promise<ByEngine<ReadonlyArray<string>>>;
  readonly askFunctions: (asked: FunctionsAsked) => Promise<ByEngine<FunctionsAnswered>>;
  readonly close: () => Promise<void>;
}

// The origin each page is served from: a font's source is asked by whether the engine asks for its
// file, which a page of no origin cannot. It is a secure context, as a page served over HTTPS
// and the tests' localhost are: Chromium reads `paint()` in one alone.
const origin = "https://engines.test/";

// The three engines, each with a page in standards mode: a page with no doctype reads a number
// as a length for some properties.
const started = async (versions: ByEngine<string>): Promise<Engines> => {
  const launched: Array<Browser> = [];
  let pages: Array<{ readonly browser: Browser; readonly page: Page }>;

  try {
    pages = await Promise.all(
      engineNames.map(async (engine) => {
        const browser = await launchers[engine].launch();
        launched.push(browser);

        if (browser.version() !== versions[engine]) {
          throw new Error(
            `${engine} is ${browser.version()} and Playwright pins ${versions[engine]}: run pnpm exec playwright install`,
          );
        }

        const page = await browser.newPage();

        // The page, and nothing for any file it asks for.
        await page.route(`${origin}**`, (route) =>
          route.request().url() === origin
            ? route.fulfill({
                contentType: "text/html",
                body: "<!doctype html><html><head></head><body></body></html>",
              })
            : route.fulfill({ status: 404, body: "" }),
        );

        await page.goto(origin);

        return { browser, page };
      }),
    );
  } catch (error) {
    await Promise.allSettled(launched.map((browser) => browser.close()));
    throw error;
  }

  const [a, b, c] = pages;

  if (a === undefined || b === undefined || c === undefined) throw new Error("no engine started");

  const all = async <T>(of: (page: Page) => Promise<T>): Promise<ByEngine<T>> => {
    const [chromiumAnswer, firefoxAnswer, webkitAnswer] = await Promise.all([
      of(a.page),
      of(b.page),
      of(c.page),
    ]);

    return { chromium: chromiumAnswer, firefox: firefoxAnswer, webkit: webkitAnswer };
  };

  return {
    askDrawn: async (asked) => {
      // Chromium hides scrollbars when it runs headless, and draws them with this left out.
      const shown = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
      const pages = await Promise.all([shown.newPage(), b.browser.newPage(), c.browser.newPage()]);

      const camera = (page: Page): Camera => ({
        view: (viewport) => page.setViewportSize(viewport),
        shot: async (rules, markup) => {
          await page.evaluate(staged, [rules, markup] as const);

          return (await page.screenshot()).toString("base64");
        },
      });

      const [onChromium, onFirefox, onWebkit] = pages;

      try {
        const [chromiumDrawn, firefoxDrawn, webkitDrawn] = await Promise.all([
          drawnOn(camera(onChromium), asked.chromium),
          drawnOn(camera(onFirefox), asked.firefox),
          drawnOn(camera(onWebkit), asked.webkit),
        ]);

        return { chromium: chromiumDrawn, firefox: firefoxDrawn, webkit: webkitDrawn };
      } finally {
        await Promise.all([shown.close(), onFirefox.close(), onWebkit.close()]);
      }
    },
    ask: (asked) => all((page) => page.evaluate(probe, asked)),
    askPseudo: (asked) => all((page) => page.evaluate(applied, asked)),
    askRules: (asked) => all((page) => page.evaluate(kept, asked)),
    askSources: (asked) => all((page) => page.evaluate(loaded, asked)),
    askNamed: (asked) => all((page) => page.evaluate(read, asked)),
    askFunctions: (asked) => all((page) => page.evaluate(functionsAnswered, asked)),
    close: async () => {
      await Promise.all(pages.map(({ browser }) => browser.close()));
    },
  };
};

// What discovery adds to one property, with nothing where it adds nothing.
const discoveredOf = (words: ReadonlyArray<string>, kinds: ReadonlyArray<string>): Discovered => {
  if (words.length > 0 && kinds.length > 0) return { words, kinds };

  if (words.length > 0) return { words };

  return kinds.length > 0 ? { kinds } : {};
};

// What a property sets in any engine, and the engines that read each name beyond the data.
const setsOf = (
  first: ByEngine<Answered>,
): Pick<EngineFile, "sets"> & {
  readonly beyond: Readonly<Record<string, ReadonlyArray<Engine>>>;
} => {
  const sets: Record<string, ReadonlyArray<string>> = {};
  const beyond: Record<string, Array<Engine>> = {};

  const note = (name: string, longhands: ReadonlyArray<string>): void => {
    if (longhands.length > 0)
      sets[name] = [...new Set([...(sets[name] ?? []), ...longhands])].sort();
  };

  for (const engine of engineNames) {
    for (const [name, longhands] of Object.entries(first[engine].sets)) note(name, longhands);

    for (const name of first[engine].beyond) {
      beyond[name] = [...(beyond[name] ?? []), engine];

      // What a name beyond the data sets, where that is not itself: its longhands, or the
      // property it is another name of.
      note(
        name,
        (first[engine].found[name]?.sets ?? []).filter((set) => set !== name),
      );
    }
  }

  return { sets, beyond };
};

// What any engine found of a property in either round: its keywords, less the ones every
// property takes, and its kinds.
const everyFound = (rounds: ReadonlyArray<ByEngine<Answered>>, name: string): Discovered => {
  const all = rounds.flatMap((round) =>
    engineNames.flatMap((engine) => round[engine].found[name] ?? []),
  );

  return discoveredOf(
    [...new Set(all.flatMap((one) => one.words))].filter((word) => !wide.includes(word)).sort(),
    [...new Set(all.flatMap((one) => one.kinds))].sort(),
  );
};

// What discovery adds to the file: for a row of the draft table, the words and the kinds its
// grammar lacks, and for a property with no grammar everything found.
const foundOf = (
  draft: EngineFile,
  rounds: ReadonlyArray<ByEngine<Answered>>,
  names: ReadonlyArray<string>,
): EngineFile["found"] => {
  const rows = new Map(generateFrom(answersFrom(draft)).draft.map((row) => [row.css, row]));
  const bare = new Set([...Object.keys(draft.beyond), ...bareNames()]);
  const found: Record<string, Discovered> = {};

  for (const name of [...new Set([...names, ...Object.keys(draft.beyond)])].sort()) {
    const row = rows.get(name);
    const all = everyFound(rounds, name);

    // A name with no row is a shorthand or another name, unless the data gives it no grammar:
    // nothing is added to it. Nor to a name beyond the data that sets another, of which
    // `bareOf` makes no key.
    const skipped =
      row === undefined &&
      (!bare.has(name) || (draft.sets[name] ?? []).some((set) => !/^-[a-z]+-/.test(set)));

    const lengths =
      row?.kinds.includes("length") === true || all.kinds?.includes("length") === true;

    const one = discoveredOf(
      (all.words ?? []).filter((word) => row?.words.includes(word) !== true),
      // A length is written as a percentage where an engine reads one: no second kind says so.
      (all.kinds ?? []).filter(
        (kind) => row?.kinds.includes(kind) !== true && !(kind === "percentage" && lengths),
      ),
    );

    if (!skipped && Object.keys(one).length > 0) found[name] = one;
  }

  return found;
};

// The pseudo-elements: they are asked about the keys of the table the answers give. Where a
// computed style is no proof (scripts/engine-drawn.ts), each key is drawn as well.
const appliedOf = async (
  engines: Engines,
  file: EngineFile,
): Promise<Pick<EngineFile, "applies" | "undrawn" | "uncomputed" | "plain" | "pseudoReads">> => {
  const table = generateFrom(answersFrom(file));
  const keys = triedOf(table.rows, declaring(table.twins, table.alone), table.alone, file.sets);
  const computed = await engines.askPseudo({ stages, keys });
  const names = keys.map((key) => key.name);

  const declarationsOf = (name: string): ReadonlyArray<string> =>
    keys.find((key) => key.name === name)?.declarations ?? [];

  const drawnIn = (engine: Engine): ReadonlyArray<DrawStage> =>
    drawStages.filter(
      (stage) => stage.engines.includes(engine) && computed[engine].reads.includes(stage.pseudo),
    );

  // On a line's pseudo-elements every key the engine computes there; on a control's parts, where
  // the engine computes no style or not what it draws, every key a plain element shows.
  const drawings = each((engine) =>
    drawnIn(engine).flatMap((stage) =>
      (stage.plain
        ? (computed[engine].applies[stage.pseudo] ?? [])
        : names.filter((name) => computed[engine].plain.includes(name))
      ).map((name) => ({ pseudo: stage.pseudo, key: name, declarations: declarationsOf(name) })),
    ),
  );

  const pictured = await engines.askDrawn(drawings);

  // By the engine, `pseudo|key` of what it computes and does not draw, and of what it draws and
  // computes no style of.
  const undrawn = each((engine) => {
    const { drawn, unshown } = pictured[engine];

    return new Set(
      drawnIn(engine).flatMap((stage) =>
        (computed[engine].applies[stage.pseudo] ?? [])
          .map((name) => `${stage.pseudo}|${name}`)
          .filter((id) => !drawn.includes(id) && !(stage.plain && unshown.includes(id))),
      ),
    );
  });

  const uncomputed = each((engine) => {
    const { drawn } = pictured[engine];

    return new Set(
      drawn.filter((id) => {
        const [pseudo = "", name = ""] = id.split("|");

        return !(computed[engine].applies[pseudo] ?? []).includes(name);
      }),
    );
  });

  const drawn = each((engine): PseudoAnswered => ({
    ...computed[engine],
    applies: Object.fromEntries(
      stages.map((stage) => [
        stage.pseudo,
        names.filter(
          (name) =>
            uncomputed[engine].has(`${stage.pseudo}|${name}`) ||
            ((computed[engine].applies[stage.pseudo] ?? []).includes(name) &&
              !undrawn[engine].has(`${stage.pseudo}|${name}`)),
        ),
      ]),
    ),
  }));

  // By the pseudo-element and the key, the engines of one of the two records above.
  const byPseudo = (record: ByEngine<ReadonlySet<string>>) =>
    Object.fromEntries(
      drawStages.map((stage) => [
        stage.pseudo,
        Object.fromEntries(
          names.flatMap((name) => {
            const engines = engineNames.filter((engine) =>
              record[engine].has(`${stage.pseudo}|${name}`),
            );

            return engines.length === 0 ? [] : [[name, engines.join(" ")]];
          }),
        ),
      ]),
    );

  return {
    undrawn: byPseudo(undrawn),
    uncomputed: byPseudo(uncomputed),
    plain: said(
      each((engine) => new Set(drawn[engine].plain)),
      names,
    ),
    pseudoReads: said(
      each((engine) => new Set(drawn[engine].reads)),
      stages.map((stage) => stage.pseudo),
    ),
    applies: Object.fromEntries(
      stages.map((stage) => [
        stage.pseudo,
        said(
          each((engine) => new Set(drawn[engine].applies[stage.pseudo])),
          names,
        ),
      ]),
    ),
  };
};

// What the engines keep of each form of an at-rule, and the sources they load.
const descriptorsOf = async (engines: Engines): Promise<EngineFile["descriptors"]> => {
  const answered = await engines.askRules(forms);
  const loading = await engines.askSources(sources);

  return said(
    each((engine) => new Set([...answered[engine], ...loading[engine]])),
    [...forms, ...sources].map((form) => form.id),
  );
};

/** The names of what is no property, by kind, as the data has them. */
export const namedOf = (): Parameters<typeof inventoryAsked>[0] => {
  // SAFETY: the package's own file; names are all that is read.
  const data = JSON.parse(dataFile()) as {
    readonly atrules: ReadonlyArray<{
      readonly name: string;
      readonly descriptors?: ReadonlyArray<{ readonly name: string }>;
    }>;
    readonly selectors: ReadonlyArray<{ readonly name: string }>;
  };

  const featuresOf = (rule: string): ReadonlyArray<string> =>
    (data.atrules.find((one) => one.name === rule)?.descriptors ?? []).map((one) => one.name);

  return {
    atrules: data.atrules.map((one) => one.name),
    selectors: data.selectors.map((one) => one.name),
    media: featuresOf("@media"),
    container: featuresOf("@container"),
  };
};

// What the engines read of what is no property.
const inventoryOf = async (engines: Engines): Promise<EngineFile["inventory"]> => {
  const asked = inventoryAsked(namedOf());
  const answered = await engines.askNamed(asked);

  return said(
    each((engine) => new Set(answered[engine])),
    asked.map((one) => `${one.kind}|${one.id}`),
  );
};

// A name of the grammar as the data writes it where it refers to it: `<color>`, `<alpha()>`,
// `<'width'>`, a range or a multiplier after it left out.
const referenced = /<(?:'([a-z-]+)'|([a-zA-Z0-9-]+\(\))|([a-zA-Z0-9-]+))(?:\s*\[[^\]]*\])?>/g;

/** By a name of the grammar, the types, properties and functions whose grammar refers to it. */
type Referrers = ReadonlyMap<string, ReadonlySet<string>>;

const referrersOf = (): Referrers => {
  // SAFETY: the package's own file; names, grammars and what a function is for are all read.
  const data = JSON.parse(dataFile()) as {
    readonly properties: ReadonlyArray<{ readonly name: string; readonly syntax?: string }>;
    readonly types: ReadonlyArray<{ readonly name: string; readonly syntax?: string }>;
    readonly functions: ReadonlyArray<{
      readonly name: string;
      readonly syntax?: string;
      readonly for?: ReadonlyArray<string>;
    }>;
  };

  const properties = new Set(data.properties.map((property) => property.name));
  const referrers = new Map<string, Set<string>>();

  const refer = (to: string, from: string): void => {
    referrers.set(to, new Set([...(referrers.get(to) ?? []), from]));
  };

  const read = (from: string, syntax: string | undefined): void => {
    for (const [, property, fn, type] of (syntax ?? "").matchAll(referenced)) {
      refer(property === undefined ? (fn ?? type ?? "") : `'${property}'`, from);
    }
  };

  for (const type of data.types) read(type.name, type.syntax);

  for (const property of data.properties) read(`'${property.name}'`, property.syntax);

  for (const fn of data.functions) {
    read(fn.name, fn.syntax);

    // What a function is for: a type, a property or another function.
    for (const one of fn.for ?? []) {
      const name = one.replace(/^<(.*)>$/, "$1");

      refer(fn.name, properties.has(name) ? `'${name}'` : name);
    }
  }

  return referrers;
};

/**
 * The properties whose grammar in the data takes what `of` names: a function (`alpha()`), a type
 * (`color`) or a property (`'width'`), through each type and property that refers to it. The
 * grammar of another function is not gone through: a type it takes is its argument, not a value.
 */
export const grammarOf = (
  of: string,
  referrers: Referrers = referrersOf(),
): ReadonlyArray<string> => {
  const found = new Set<string>();
  const seen = new Set([of]);
  const next = [of];

  for (let name = next.pop(); name !== undefined; name = next.pop()) {
    for (const from of referrers.get(name) ?? []) {
      if (seen.has(from)) continue;

      seen.add(from);

      if (from.startsWith("'")) found.add(from.slice(1, -1));

      if (!from.endsWith("()")) next.push(from);
    }
  }

  return [...found].sort();
};

/**
 * Where each function of the data is tried: the properties a sample names, or the ones its
 * grammar takes less those an engine reads as a shorthand or another name, which set the ones
 * tried.
 */
export const functionsTriedOf = (file: Pick<EngineFile, "sets">): Tried => {
  // SAFETY: the package's own file; a function's name is all that is read.
  const data = JSON.parse(dataFile()) as {
    readonly functions: ReadonlyArray<{ readonly name: string }>;
  };

  const names = [...new Set(data.functions.map((fn) => fn.name))].sort();
  const referrers = referrersOf();

  return Object.fromEntries(
    names.map((name) => [
      name,
      Object.fromEntries(
        (samples[name] ?? []).map((sample) => [
          sample.text,
          sample.properties ??
            [...new Set([sample.of ?? name].flat().flatMap((of) => grammarOf(of, referrers)))]
              .sort()
              .filter((property) => file.sets[property] === undefined),
        ]),
      ),
    ]),
  );
};

// What the engines answered of one function: `said` tells whether an engine read or computed a
// probe of it.
const functionAnswerOf = (
  texts: Tried[string],
  own: ReadonlyArray<Probe>,
  said: (engine: Engine, of: "reads" | "computes", probe: Probe) => boolean,
): FunctionAnswer => {
  const any = (of: "reads" | "computes"): string =>
    engineNames.filter((engine) => own.some((probe) => said(engine, of, probe))).join(" ");

  const takesOf = (text: string): Readonly<Record<string, string>> =>
    Object.fromEntries(
      own.flatMap((probe) => {
        const engines = engineNames.filter((engine) => said(engine, "reads", probe)).join(" ");

        return probe.text !== text || engines === "" ? [] : [[probe.property, engines]];
      }),
    );

  return {
    tried: texts,
    reads: any("reads"),
    computes: any("computes"),
    takes: Object.fromEntries(Object.keys(texts).map((text) => [text, takesOf(text)])),
  };
};

// What the engines read and compute of each function, and which of the selectors and rules
// written from the step compute.
const functionsOf = async (
  engines: Engines,
  file: Pick<EngineFile, "sets">,
): Promise<Pick<EngineFile, "functions" | "computes">> => {
  const tried = functionsTriedOf(file);
  const probes = probesOf(tried);
  const answers = await engines.askFunctions({ probes, named: namedComputed });

  const sets = each((engine) => ({
    reads: new Set(answers[engine].reads),
    computes: new Set(answers[engine].computes),
    named: new Set(answers[engine].named),
  }));

  return {
    functions: Object.fromEntries(
      Object.entries(tried).map(([name, texts]) => [
        name,
        functionAnswerOf(
          texts,
          probes.filter((probe) => probe.name === name),
          (engine, of, probe) => sets[engine][of].has(probeId(probe)),
        ),
      ]),
    ),
    computes: Object.fromEntries(
      namedComputed.map((one) => [
        one.id,
        engineNames.filter((engine) => sets[engine].named.has(one.id)).join(" "),
      ]),
    ),
  };
};

const main = async (): Promise<void> => {
  const versions = pinned();
  const engines = await started(versions);

  try {
    // `--rules` asks of the at-rules alone, `--pseudo` of the pseudo-elements alone and
    // `--functions` of the functions alone: each keeps the rest of the file.
    const alone = (["--rules", "--pseudo", "--functions"] as const).find((flag) =>
      process.argv.includes(flag),
    );

    if (alone !== undefined) {
      // SAFETY: the file this script writes, of this interface.
      const held = JSON.parse(readFileSync(enginesFile, "utf8")) as EngineFile;

      if (JSON.stringify(held.engines) !== JSON.stringify(versions)) {
        throw new Error("the file was written for other engines: run the whole step");
      }

      const asking: Readonly<Record<typeof alone, () => Promise<Partial<EngineFile>>>> = {
        "--rules": async () => ({
          descriptors: await descriptorsOf(engines),
          inventory: await inventoryOf(engines),
        }),
        "--pseudo": () => appliedOf(engines, held),
        "--functions": () => functionsOf(engines, held),
      };

      const part = await asking[alone]();

      writeFileSync(enginesFile, `${JSON.stringify({ ...held, ...part }, null, 1)}\n`);

      return;
    }

    // The names first: which of two names of one property is the key depends on them, and the
    // draft table is asked about under the names it then has.
    const names = namesOf();
    const dataPool = poolOf();
    const first = await engines.ask({ names, questions: [], pool: dataPool, kinds: kindTexts });

    // An engine's own keywords: the ones in the values its properties compute to.
    const computed = [...new Set(engineNames.flatMap((engine) => first[engine].initials))].filter(
      (word) => !dataPool.includes(word),
    );

    const again = await engines.ask({ names, questions: [], pool: computed, kinds: {} });
    const { sets, beyond } = setsOf(first);

    const draft: EngineFile = {
      engines: versions,
      asked: "",
      properties: said(
        each((engine) => new Set(first[engine].names)),
        names,
      ),
      answers: {},
      sets,
      beyond: Object.fromEntries(
        Object.keys(beyond)
          .sort()
          .map((name) => [name, (beyond[name] ?? []).join(" ")]),
      ),
      pool: [...dataPool, ...computed].sort(),
      found: {},
      applies: {},
      undrawn: {},
      uncomputed: {},
      plain: {},
      pseudoReads: {},
      descriptors: {},
      inventory: {},
      functions: {},
      computes: {},
      lies: { chromium: 0, firefox: 0, webkit: 0 },
    };

    const discovered: EngineFile = { ...draft, found: foundOf(draft, [first, again], names) };
    const asked = askedOf(discovered);
    const second = await engines.ask(asked);

    const file: EngineFile = {
      ...discovered,
      asked: hashOf(asked),
      answers: said(
        each((engine) => new Set(second[engine].ids)),
        [...new Set(asked.questions.map((question) => question.id))],
      ),
      lies: each((engine) => second[engine].lies.length),
    };

    const whole: EngineFile = {
      ...file,
      ...(await appliedOf(engines, file)),
      descriptors: await descriptorsOf(engines),
      inventory: await inventoryOf(engines),
      ...(await functionsOf(engines, file)),
    };

    writeFileSync(enginesFile, `${JSON.stringify(whole, null, 1)}\n`);
  } finally {
    await engines.close();
  }
};

if (process.argv[1] === import.meta.filename) await main();
