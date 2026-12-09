// Asks the browser engines what of the property table they read, and writes scripts/engines.json.
//
//   node scripts/engines.ts           asks Chromium, Firefox and WebKit as the pinned Playwright installs them
//   node scripts/engines.ts --rules   asks them of what is no property alone: the at-rules'
//                                     descriptors, selectors and features (scripts/engine-rules.ts,
//                                     scripts/engine-inventory.ts)
//   node scripts/engines.ts --pseudo  asks them of the pseudo-elements alone
//                                     (scripts/engine-pseudo.ts)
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

import { chromium, firefox, webkit, type BrowserType, type Page } from "playwright";

import { declaring } from "../src/internal/emit.ts";
import { engineWords, untypedSamples } from "./by-hand.ts";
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
  readonly askDrawn: (
    asked: ByEngine<ReadonlyArray<Drawing>>,
  ) => Promise<ByEngine<ReadonlyArray<string>>>;
  readonly askRules: (asked: ReadonlyArray<Form>) => Promise<ByEngine<ReadonlyArray<string>>>;
  readonly askSources: (asked: ReadonlyArray<Form>) => Promise<ByEngine<ReadonlyArray<string>>>;
  readonly askNamed: (asked: ReadonlyArray<Named>) => Promise<ByEngine<ReadonlyArray<string>>>;
  readonly close: () => Promise<void>;
}

// The origin each page is served from: a font's source is asked by whether the engine asks for its
// file, which a page of no origin cannot.
const origin = "http://engines.test/";

// The three engines, each with a page in standards mode: a page with no doctype reads a number
// as a length for some properties.
const started = async (versions: ByEngine<string>): Promise<Engines> => {
  const pages = await Promise.all(
    engineNames.map(async (engine) => {
      const browser = await launchers[engine].launch();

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

  const engineOf = (page: Page): Engine =>
    page === a.page ? "chromium" : page === b.page ? "firefox" : "webkit";

  return {
    askDrawn: (asked) => all((page) => drawnOn(page, asked[engineOf(page)])),
    ask: (asked) => all((page) => page.evaluate(probe, asked)),
    askPseudo: (asked) => all((page) => page.evaluate(applied, asked)),
    askRules: (asked) => all((page) => page.evaluate(kept, asked)),
    askSources: (asked) => all((page) => page.evaluate(loaded, asked)),
    askNamed: (asked) => all((page) => page.evaluate(read, asked)),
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

/** A key to draw on a pseudo-element of a line of text, with the declarations to try. */
interface Drawing {
  readonly pseudo: string;
  readonly key: string;
  readonly declarations: ReadonlyArray<string>;
}

// The pseudo-elements of a line of text whose computed style is no proof: WebKit computes there
// every value it is given (round 2: `padding-inline-start: 40px` on `::first-line`, drawn by no
// engine). A key is taken there where a declaration of it changes what the engine draws.
const drawnPseudos: ReadonlyArray<string> = ["::first-line", "::first-letter"];

// The keys of `asked` a declaration of which changes the picture of a paragraph's first line or
// letter, against the same paragraph without it.
const drawnOn = async (
  page: Page,
  asked: ReadonlyArray<Drawing>,
): Promise<ReadonlyArray<string>> => {
  if (asked.length === 0) return [];

  await page.setViewportSize({ width: 480, height: 200 });
  await page.evaluate(() => {
    const sheet = document.createElement("style");
    const paragraph = document.createElement("p");

    sheet.id = "drawn";
    paragraph.setAttribute("data-x", "");
    paragraph.setAttribute(
      "style",
      "margin:24px;inline-size:300px;font:20px/1.5 monospace;background-color:#eee",
    );
    paragraph.append("first line text", document.createElement("br"), "second");
    document.body.replaceChildren(sheet, paragraph);
  });

  // What a key is drawn against: a border, an outline, a stroke, an emphasis and a line under
  // the text, so that a key that colors, rounds or places one of them changes the picture.
  const lines = [
    "border-style:solid",
    "border-color:#00f",
    "border-radius:6px",
    "outline-style:solid",
    "column-rule-style:solid",
    "-webkit-text-stroke-width:1px",
    "text-emphasis-style:dot",
    "text-decoration-line:underline",
  ].join(";");

  const shot = async (pseudo: string, declarations: string): Promise<string> => {
    await page.evaluate((text) => {
      const sheet = document.getElementById("drawn");

      if (sheet !== null) sheet.textContent = text;
    }, `[data-x]${pseudo}{${lines};${declarations}}`);

    return (await page.screenshot()).toString("base64");
  };

  const controls = new Map<string, string>();
  const drawn: Array<string> = [];

  for (const { pseudo, key, declarations } of asked) {
    const control = controls.get(pseudo) ?? (await shot(pseudo, ""));

    controls.set(pseudo, control);

    for (const declaration of declarations) {
      if ((await shot(pseudo, declaration)) !== control) {
        drawn.push(`${pseudo}|${key}`);

        break;
      }
    }
  }

  return drawn;
};

// The pseudo-elements: they are asked about the keys of the table the answers give.
const appliedOf = async (
  engines: Engines,
  file: EngineFile,
): Promise<Pick<EngineFile, "applies" | "undrawn" | "plain" | "pseudoReads">> => {
  const table = generateFrom(answersFrom(file));
  const keys = triedOf(table.rows, declaring(table.twins, table.alone), table.alone, file.sets);
  const computed = await engines.askPseudo({ stages, keys });
  const names = keys.map((key) => key.name);

  // On a line's pseudo-elements, a key some engines compute and others do not is drawn by each
  // engine that computes it: one that does not draw it does not apply it.
  const disputed = (pseudo: string): ReadonlyArray<string> =>
    names.filter((name) => {
      const count = engineNames.filter((engine) =>
        (computed[engine].applies[pseudo] ?? []).includes(name),
      ).length;

      return count > 0 && count < engineNames.length;
    });

  const drawings = each((engine) =>
    drawnPseudos.flatMap((pseudo) =>
      disputed(pseudo)
        .filter((name) => (computed[engine].applies[pseudo] ?? []).includes(name))
        .map((name) => ({
          pseudo,
          key: name,
          declarations: keys.find((key) => key.name === name)?.declarations ?? [],
        })),
    ),
  );

  const pictured = await engines.askDrawn(drawings);

  const undrawn = each((engine) =>
    drawings[engine].flatMap(({ pseudo, key }) =>
      pictured[engine].includes(`${pseudo}|${key}`) ? [] : [`${pseudo}|${key}`],
    ),
  );

  const drawn = each((engine): PseudoAnswered => ({
    ...computed[engine],
    applies: Object.fromEntries(
      Object.entries(computed[engine].applies).map(([pseudo, applying]) => [
        pseudo,
        applying.filter((name) => !undrawn[engine].includes(`${pseudo}|${name}`)),
      ]),
    ),
  }));

  return {
    undrawn: Object.fromEntries(
      drawnPseudos.map((pseudo) => [
        pseudo,
        Object.fromEntries(
          names.flatMap((name) => {
            const engines = engineNames.filter((engine) =>
              undrawn[engine].includes(`${pseudo}|${name}`),
            );

            return engines.length === 0 ? [] : [[name, engines.join(" ")]];
          }),
        ),
      ]),
    ),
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

const main = async (): Promise<void> => {
  const versions = pinned();
  const engines = await started(versions);

  // `--rules` asks of the at-rules alone, and `--pseudo` of the pseudo-elements alone: each
  // keeps the rest of the file.
  if (process.argv.includes("--rules") || process.argv.includes("--pseudo")) {
    // SAFETY: the file this script writes, of this interface.
    const held = JSON.parse(readFileSync(enginesFile, "utf8")) as EngineFile;

    if (JSON.stringify(held.engines) !== JSON.stringify(versions)) {
      throw new Error("the file was written for other engines: run the whole step");
    }

    const part = process.argv.includes("--rules")
      ? { descriptors: await descriptorsOf(engines), inventory: await inventoryOf(engines) }
      : await appliedOf(engines, held);

    writeFileSync(enginesFile, `${JSON.stringify({ ...held, ...part }, null, 1)}\n`);
    await engines.close();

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
    plain: {},
    pseudoReads: {},
    descriptors: {},
    inventory: {},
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
  };

  writeFileSync(enginesFile, `${JSON.stringify(whole, null, 1)}\n`);

  await engines.close();
};

if (process.argv[1] === import.meta.filename) await main();
