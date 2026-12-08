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
  /** Unprefixed properties an engine reads that the data lacks. */
  readonly beyond: Readonly<Record<string, string>>;
  /** How many answers of `CSS.supports` the declaration read back contradicted. */
  readonly lies: Readonly<Record<Engine, number>>;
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

const listed = (engines: string | undefined): ReadonlyArray<Engine> =>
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
}

export const answersFrom = (file: EngineFile): Answers => ({
  file,
  versions: `${titles.chromium} ${file.engines.chromium}, ${titles.firefox} ${file.engines.firefox} and ${titles.webkit} ${file.engines.webkit}`,
  reads: (css) => listed(file.properties[css]),
  yes: (id) => listed(file.answers[id]),
});

/** The committed answers, or `undefined` before the engines were first asked. */
export const answersOf = (): Answers | undefined => {
  if (!existsSync(enginesFile)) return undefined;

  // SAFETY: the file scripts/engines.ts writes, of this interface.
  return answersFrom(JSON.parse(readFileSync(enginesFile, "utf8")) as EngineFile);
};
