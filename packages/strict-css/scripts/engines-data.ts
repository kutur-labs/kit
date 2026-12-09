// The committed answers of the browser engines, scripts/engines.json, as the generator of the
// property table reads them. scripts/engines.ts writes the file.

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

export const engineNames = ["chromium", "firefox", "webkit"] as const;

export type Engine = (typeof engineNames)[number];

const titles: Readonly<Record<Engine, string>> = {
  chromium: "Chromium",
  firefox: "Firefox",
  webkit: "WebKit",
};

/** scripts/engines.json. An entry names the engines that read it; one left out is read by all. */
export interface EngineFile {
  /** The versions asked: the ones the pinned Playwright installs. */
  readonly engines: Readonly<Record<Engine, string>>;
  /** A hash of what was asked: the file is stale when the draft table asks anything else. */
  readonly asked: string;
  /** By the property's name in CSS. */
  readonly properties: Readonly<Record<string, string>>;
  /** By the question's id: see scripts/engine-probe.ts. */
  readonly answers: Readonly<Record<string, string>>;
  /** A property an engine reads as a shorthand, with the longhands it sets. */
  readonly sets: Readonly<Record<string, ReadonlyArray<string>>>;
  /** Properties an engine lists that the data lacks, each with the engines that read it. */
  readonly beyond: Readonly<Record<string, string>>;
  /**
   * The keywords every property was tried with: every identifier of the data, and every one in
   * a value an engine computes for an element nothing styles.
   */
  readonly pool: ReadonlyArray<string>;
  /**
   * What an engine reads of a property that the data does not give it: keywords of the pool and
   * kinds of value. By the property's name in CSS.
   */
  readonly found: Readonly<Record<string, Discovered>>;
  /**
   * By the pseudo-element and the key: the engines whose computed style of the pseudo-element a
   * declaration of the key changes. See scripts/engine-pseudo.ts.
   */
  readonly applies: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /**
   * By a pseudo-element the engine step draws (scripts/engine-drawn.ts) and the key: the engines
   * whose computed style a declaration changes there and whose drawing it does not. They are
   * left out of `applies`. WebKit computes on a line's pseudo-elements every value it is given,
   * whether it draws it or not.
   */
  readonly undrawn: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /**
   * By a pseudo-element the engine step draws and the key: the engines that draw a declaration
   * there that changes no style they compute, as Chromium and WebKit compute none of their own
   * for a slider's thumb. They are in `applies`.
   */
  readonly uncomputed: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** By the key: the engines whose computed style of a plain element its declaration changes. */
  readonly plain: Readonly<Record<string, string>>;
  /** By the pseudo-element: the engines that read it, left out where every one does. */
  readonly pseudoReads: Readonly<Record<string, string>>;
  /**
   * By the form's id (`@font-face|font-weight|bold`): the engines that keep the form of an
   * at-rule when they read it back from the CSSOM. See scripts/engine-rules.ts.
   */
  readonly descriptors: Readonly<Record<string, string>>;
  /**
   * By `kind|name` (`selector|:lang()`, `atrule|@scope`, `media|hover`): the engines that read
   * what is no property. See scripts/engine-inventory.ts.
   */
  readonly inventory: Readonly<Record<string, string>>;
  /**
   * By the function's name in the data: what the engines read and compute of it, and where it
   * was tried. See scripts/engine-functions.ts.
   */
  readonly functions: Readonly<Record<string, FunctionAnswer>>;
  /**
   * By `kind|name` of a selector, an at-rule or a descriptor `named` of
   * scripts/engine-functions.ts: the engines whose computed style a rule of it changes. What a page cannot reach is left out
   * (`unreached` of scripts/engine-functions.ts).
   */
  readonly computes: Readonly<Record<string, string>>;
  /** How many answers of `CSS.supports` the declaration read back contradicted. */
  readonly lies: Readonly<Record<Engine, number>>;
}

/** What the engines read and compute of one function. Each list of engines is written out. */
export interface FunctionAnswer {
  /** By the text of the function, the properties it was tried under. */
  readonly tried: Readonly<Record<string, ReadonlyArray<string>>>;
  /** The engines that read it under any property. */
  readonly reads: string;
  /** The engines whose computed style, or the size of whose box, it changes under any. */
  readonly computes: string;
  /** By the text and a property some engine reads the text under, the engines that do. */
  readonly takes: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/** What discovery adds to one property. */
export interface Discovered {
  readonly words?: ReadonlyArray<string>;
  readonly kinds?: ReadonlyArray<string>;
}

export const enginesFile = path.join(import.meta.dirname, "engines.json");

/** The versions of the engines the pinned Playwright installs. */
export const pinned = (): Readonly<Record<Engine, string>> => {
  const require = createRequire(import.meta.url);

  const file = path.join(
    path.dirname(require.resolve("playwright/package.json")),
    "..",
    "playwright-core",
    "browsers.json",
  );

  // SAFETY: Playwright's own list of the browsers it installs; the two fields read are strings.
  const { browsers } = JSON.parse(readFileSync(file, "utf8")) as {
    readonly browsers: ReadonlyArray<{ readonly name: string; readonly browserVersion?: string }>;
  };

  const versionOf = (engine: Engine): string => {
    const version = browsers.find((browser) => browser.name === engine)?.browserVersion;

    if (version === undefined) throw new Error(`Playwright pins no ${engine}`);

    return version;
  };

  return {
    chromium: versionOf("chromium"),
    firefox: versionOf("firefox"),
    webkit: versionOf("webkit"),
  };
};

const isEngine = (name: string): name is Engine => engineNames.some((engine) => engine === name);

export const listed = (engines: string | undefined): ReadonlyArray<Engine> =>
  engines === undefined ? engineNames : engines.split(" ").filter((name) => isEngine(name));

/** `Chromium and Firefox`. */
export const titled = (engines: ReadonlyArray<Engine>): string => {
  const names = engines.map((engine) => titles[engine]);

  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
};

/** The answers as the generator asks for them. */
export interface Answers {
  readonly file: EngineFile;
  /** `Chromium 159.0.8154.6, Firefox 159.0 and WebKit 27.2`. */
  readonly versions: string;
  /** The engines that read a property, by its name in CSS. */
  readonly reads: (css: string) => ReadonlyArray<Engine>;
  /** The engines that answered yes to a question. */
  readonly yes: (id: string) => ReadonlyArray<Engine>;
  /** What the engines read of a property beyond its grammar in the data. */
  readonly found: (css: string) => Discovered;
  /**
   * Whether a pseudo-element takes a key: an engine applies it there, or none can be asked,
   * since the key changes no computed style of a plain element either.
   */
  readonly applies: (pseudo: string, key: string) => boolean;
  /** The pseudo-elements the engines were asked about. */
  readonly pseudos: ReadonlyArray<string>;
  /** The engines that read a pseudo-element. */
  readonly pseudoReads: (pseudo: string) => ReadonlyArray<Engine>;
}

export const answersFrom = (file: EngineFile): Answers => ({
  file,
  versions: `${titles.chromium} ${file.engines.chromium}, ${titles.firefox} ${file.engines.firefox} and ${titles.webkit} ${file.engines.webkit}`,
  reads: (css) => listed(file.properties[css]),
  yes: (id) => listed(file.answers[id]),
  found: (css) => file.found[css] ?? {},
  applies: (pseudo, key) =>
    listed(file.applies[pseudo]?.[key]).length > 0 || listed(file.plain[key]).length === 0,
  pseudos: Object.keys(file.applies),
  pseudoReads: (pseudo) => listed(file.pseudoReads[pseudo]),
});

/** The committed answers, or `undefined` before the engines were first asked. */
export const answersOf = (): Answers | undefined => {
  if (!existsSync(enginesFile)) return undefined;

  // SAFETY: the file scripts/engines.ts writes, of this interface.
  return answersFrom(JSON.parse(readFileSync(enginesFile, "utf8")) as EngineFile);
};
