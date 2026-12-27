/**
 * The Vite plugin. It runs each style module (`*.css.ts`) at build time and puts in its place a
 * module that holds its exports as literals: a recipe's tables, a look's classes, an override's
 * classes, a condition's text. No import of the library, no call. The stylesheet is a file the
 * build writes, with a rule for each class those literals hold.
 *
 * ```ts
 * // vite.config.ts, and the Vitest config
 * import { strictCss } from "@kutur-kit/strict-css/vite"
 *
 * export default defineConfig({ plugins: [strictCss()] })
 * ```
 *
 * `vite build` names classes with short names assigned over the whole app and links the
 * stylesheet from `index.html` by a content-hashed address. `vite dev` and Vitest use hashed
 * names, and each compiled module brings its own rules to the page.
 *
 * @since 0.1.0
 */

import type { Listed } from "./internal/store.ts";
import type { Wrong } from "./internal/wrong.ts";
import type {
  DevEnvironment,
  HotPayload,
  HtmlTagDescriptor,
  InferCustomEventPayload,
  Plugin,
  ResolvedConfig,
  ViteDevServer,
} from "vite";

import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as Effect from "effect/Effect";
import * as Formatter from "effect/Formatter";
import * as ManagedRuntime from "effect/ManagedRuntime";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import { parseSync } from "vite";

import { manifestOf as auditManifestOf } from "./internal/audit-manifest.ts";
import { holdTo } from "./internal/baseline.ts";
import {
  assemble,
  compile,
  appRefused,
  auditDrawablesIn,
  diagnose,
  elementsHeld,
  Evaluator,
  isRefusal,
  listedOf,
  namesFile,
  placeOf,
  printed,
  readNames,
  refusing,
  sharedTheme,
  sheetMap,
  sheetOf,
  stale,
  type Assembled,
  type Compiled,
  type Library,
  type Module,
  type Named,
  type Place,
} from "./internal/compiler.ts";
import { withdrawSupports } from "./internal/cond.ts";
import { hashed, render } from "./internal/emit.ts";
import {
  AuthoringInBundle,
  BuildOnlyImport,
  LibraryNotListed,
  ManifestInvalid,
  NamesMissing,
  NameTaken,
  NotScanned,
  printed as printedLine,
  type Refusal,
} from "./internal/errors.ts";
import { Host, innerName, layer } from "./internal/evaluator-vite.ts";
import { decodeManifest, manifestName, sourceOf, styleModule } from "./internal/manifest.ts";
import { empty, withdraw } from "./internal/registry.ts";
import { rootScheme, schemesOf } from "./internal/schemes.ts";
import { asIs, repeatedOf } from "./internal/serialize.ts";
import { definitionsOf, statementsOf } from "./internal/statement.ts";
import { walk } from "./internal/walk.ts";

// Whether this package runs from a node_modules directory, as an app installs it, rather than
// linked as source.
const isInstalled = fileURLToPath(import.meta.url)
  .split(path.sep)
  .includes("node_modules");

// A style module as the audit's manifest names it: from the app's root, so the name holds no
// directory of the machine that built it, or, for a package's module, by the package and its
// path inside it, as `@kutur-kit/ui/dist/design/looks.css.js`, not by a path through
// node_modules.
const auditModuleName = (root: string, id: string): string => {
  const marker = "/node_modules/";
  const at = id.lastIndexOf(marker);

  return at === -1 ? path.relative(root, id) : id.slice(at + marker.length);
};

/**
 * How a build names classes.
 *
 * @since 0.1.0
 * @category models
 */
export interface Names {
  /**
   * Lowercase letters in every short name, for two apps in one page. They lead a custom property
   * (`--appa`), keyframes (`appk0`) and a class (`appa0`). A class that starts with a capital
   * keeps it first, since the capital is what a contract reads the class by: the `O` of a
   * caller's override (`Oappa0`), and the capital of a token's or a mark's key (`Bapp0`).
   */
  readonly prefix?: string;
  /** Classes the build may not use. */
  readonly avoid?: ReadonlyArray<string>;
  /**
   * The `.vite/strict-css.json` of the build that wrote the stylesheet, for a server build run
   * apart from its client build.
   */
  readonly from?: string;
}

/**
 * The schemes an app draws: light alone, dark alone, or both, written in the order
 * `color-scheme` and the command's `--schemes light,dark` write them.
 *
 * @since 0.1.0
 * @category models
 */
export type Schemes = readonly ["light"] | readonly ["dark"] | readonly ["light", "dark"];

// The schemes as written, held to one spelling of each choice with a sentence: of
// `["dark", "light"]` the compiler said only that it was not one of three lists.
type Ordered<S> = S extends Schemes
  ? unknown
  : S extends ReadonlyArray<unknown>
    ? number extends S["length"]
      ? // A list widened to its items' type, or none where `undefined` is given: no scheme is
        // repeated in it (round clash1: both were said to name a scheme twice).
        Wrong<'schemes is a list whose items the types do not see: write it in place or as const, ["light", "dark"], or leave schemes out for both'>
      : InOrder<S>
    : InOrder<S>;

type InOrder<S> = S extends readonly ["dark", "light"]
  ? Wrong<'both schemes are written in the order color-scheme writes them: ["light", "dark"], as the command\'s --schemes light,dark. The order is not a preference: the system\'s setting, or a colorScheme on <html>, says which is drawn'>
  : S extends readonly []
    ? Wrong<'schemes names at least one scheme: ["light"], ["dark"] or ["light", "dark"]. Leave it out for both'>
    : Wrong<'schemes names each scheme once: ["light"], ["dark"] or ["light", "dark"]'>;

/**
 * @since 0.1.0
 * @category models
 */
export interface Options {
  /** Which files are style modules, by path. The default is `*.css.ts`, `.mts`, `.js`, `.mjs`. */
  readonly include?: RegExp;
  /** Style modules to compile besides those the entries reach, as paths from the root. */
  readonly always?: ReadonlyArray<string>;
  /**
   * `"hash"`: names that are functions of content, in every build. The default for `vite build`
   * is short names, assigned over the app; `vite dev` and Vitest always use hashed names.
   */
  readonly names?: "hash" | "short" | Names;
  /**
   * Packages whose style modules this build compiles with the app's: their classes take the
   * app's names and their rules are in the app's stylesheet. A dependency in the root's
   * `package.json` that was built with `strict-css build` is found without being listed.
   */
  readonly libraries?: ReadonlyArray<string>;
  /**
   * Modules that may import the authoring modules besides style modules. The default is test
   * files, `*.test.*` and `*.spec.*`: a look a test makes has the names a compiled one has.
   */
  readonly authoring?: RegExp;
  /**
   * The baseline: how many of the three engines that were asked (Chromium, Firefox and WebKit,
   * as scripts/engines.json has them) must read a key or a keyword for a look to take it. A
   * look that sets one fewer engines read is refused when its module is compiled, with the
   * engines that read it. The default, 1, takes what any engine reads.
   */
  readonly engines?: 1 | 2 | 3;
  /**
   * The schemes the app draws. The default is both: the page follows the system's setting, or a
   * `colorScheme` the app sets on `<html>`. The stylesheet's root states them
   * (`color-scheme: light`), and every check reads these, with a surface's scheme for itself and
   * what lies on it. A `colorScheme` outside them on an element that is no surface is refused, as
   * is a branch on the system's scheme in an app of one.
   */
  readonly schemes?: Schemes;
}

// These guards run while Vite loads its config, before a build has any modules to compile.
const texts = (value: unknown): value is ReadonlyArray<string> => {
  if (!Array.isArray(value)) return false;

  for (const item of value) if (!Predicate.isString(item)) return false;

  return true;
};

const namesOption = (value: unknown): value is NonNullable<Options["names"]> =>
  value === "hash" ||
  value === "short" ||
  (Predicate.isObject(value) &&
    (value["prefix"] === undefined || Predicate.isString(value["prefix"])) &&
    (value["avoid"] === undefined || texts(value["avoid"])) &&
    (value["from"] === undefined || Predicate.isString(value["from"])));

const schemesOption = (value: unknown): value is Schemes =>
  Array.isArray(value) &&
  ((value.length === 1 && (value[0] === "light" || value[0] === "dark")) ||
    (value.length === 2 && value[0] === "light" && value[1] === "dark"));

const optionTypes = {
  include: [Predicate.isRegExp, "one RegExp, tested against a file's path"],
  always: [texts, "a list of paths from the root"],
  names: [
    namesOption,
    '"hash", "short", or { prefix, avoid, from }: two texts and a list of class names',
  ],
  libraries: [texts, "a list of package names"],
  authoring: [
    Predicate.isRegExp,
    "one RegExp, tested against a file's path: several are joined with | in one expression",
  ],
  engines: [
    (value): value is 1 | 2 | 3 => value === 1 || value === 2 || value === 3,
    "1, 2 or 3: how many engines must read a key",
  ],
  schemes: [schemesOption, '["light"], ["dark"] or ["light", "dark"]: the schemes the app draws'],
} as const satisfies {
  readonly [K in keyof Options]-?: readonly [
    (value: unknown) => value is NonNullable<Options[K]>,
    string,
  ];
};

const isOption = (name: string): name is keyof Options => Object.hasOwn(optionTypes, name);

// An option that is not what the plugin reads is refused where the plugin is made, by name: a
// list of expressions for `authoring` was a `TypeError` of the first module Vite transformed.
// The options as `strictCss` is given them: its schemes are held to an order where it is called.
type GivenOptions = Omit<Options, "schemes"> & {
  readonly schemes?: ReadonlyArray<"light" | "dark">;
};

const checkedOptions = (options: GivenOptions): Options => {
  for (const [name, given] of Object.entries(options)) {
    if (!isOption(name)) {
      throw new TypeError(
        `strict-css: the plugin has no option ${JSON.stringify(name)}. Its options are ${Object.keys(optionTypes).join(", ")}.`,
      );
    }

    const [accepts, what] = optionTypes[name];

    if (given !== undefined && !accepts(given)) {
      throw new TypeError(
        `strict-css: the option ${name} is ${what}, and was given ${Formatter.format(given)}.`,
      );
    }
  }

  // SAFETY: each option was held to its guard above, the schemes to the three lists the plugin
  // reads, and an option of no name refused.
  return options as Options;
};

// A build of several environments resolves its config once for each, and a config file makes a
// plugin anew each time. Vite puts the first instance in place of the later ones
// (`sharedDuringBuild`) in every hook but `transformIndexHtml`, which it reads before it does:
// a page is then given to an instance that was never given a config. The instance that has the
// build answers for it, found by the root the page is under.
const linked = new Map<string, (html: string, file: string) => Promise<Array<HtmlTagDescriptor>>>();

const rootOf = (file: string): string =>
  [...linked.keys()]
    .filter((root) => file.startsWith(`${root}${path.sep}`))
    .reduce((longest, root) => (root.length > longest.length ? root : longest), "");

const virtual = "virtual:strict-css";

const devClient = "virtual:strict-css/dev";

const sharedPrefix = "virtual:strict-css/shared/";

const sheetPath = "@strict-css/sheet.css";

// Where dev serves the audit's manifest of the modules compiled so far.
const statementsPath = "@strict-css/statements.json";

// The authoring modules, by file: an import that resolves to one is an authoring import however
// it is spelled, and whichever copy of the package it is in.
const authoringNames = ["Css", "Cond", "Token", "Look", "Part", "Recipe", "Geometry"];

const here = path.dirname(fileURLToPath(import.meta.url));

const packageName = "@kutur-kit/strict-css";

// The nearest package.json above a directory, by directory.
const packages = new Map<string, { readonly directory: string; readonly manifest: unknown }>();

const packageOf = (
  directory: string,
): { readonly directory: string; readonly manifest: unknown } | undefined => {
  const held = packages.get(directory);

  if (held !== undefined) return held;

  const file = path.join(directory, "package.json");
  let found: { readonly directory: string; readonly manifest: unknown } | undefined;

  if (existsSync(file)) {
    try {
      found = { directory, manifest: JSON.parse(readFileSync(file, "utf8")) };
    } catch {
      found = { directory, manifest: undefined };
    }
  } else if (path.dirname(directory) !== directory) {
    found = packageOf(path.dirname(directory));
  }

  if (found !== undefined) packages.set(directory, found);

  return found;
};

// Whether a file is a module of a copy of this package: this one, or one a dependency brought.
const isOwn = (file: string): boolean => {
  if (file.startsWith(`${here}${path.sep}`)) return true;

  const found = packageOf(path.dirname(file));

  return (
    found !== undefined &&
    Predicate.hasProperty(found.manifest, "name") &&
    found.manifest.name === packageName &&
    /^(?:src|dist)[/\\]/.test(path.relative(found.directory, file))
  );
};

const authoringOf = (file: string): string | undefined => {
  const name = path.basename(file).replace(/\.[jt]s$/, "");

  return authoringNames.includes(name) &&
    ["src", "dist"].includes(path.basename(path.dirname(file))) &&
    isOwn(file)
    ? name
    : undefined;
};

// Where a package keeps its manifest, if `strict-css build` wrote one.
const manifestOf = (found: { readonly directory: string; readonly manifest: unknown }): string => {
  const { directory, manifest } = found;

  return path.join(
    directory,
    Predicate.hasProperty(manifest, "strictCss") && Predicate.isString(manifest.strictCss)
      ? manifest.strictCss
      : `dist/${manifestName}`,
  );
};

// A package's directory, as installed from a root.
const installed = (root: string, name: string): string | undefined => {
  for (let at = root; ; at = path.dirname(at)) {
    const candidate = path.join(at, "node_modules", name);

    if (existsSync(path.join(candidate, "package.json"))) return realpathSync(candidate);

    if (at === path.dirname(at)) return undefined;
  }
};

// The dependencies of the root's package.json that `strict-css build` compiled.
const discovered = (root: string): ReadonlyArray<string> => {
  const manifest = packageOf(root)?.manifest;

  const names = ["dependencies", "devDependencies", "peerDependencies"].flatMap((field) =>
    Predicate.hasProperty(manifest, field) && Predicate.isObject(manifest[field])
      ? Object.keys(manifest[field])
      : [],
  );

  return [...new Set(names)].filter((name) => {
    const directory = installed(root, name);
    const found = directory === undefined ? undefined : packageOf(directory);

    return found !== undefined && existsSync(manifestOf(found));
  });
};

// A specifier that may name an authoring module: the package's, or a path that ends as one does.
const mayBeAuthoring = /strict-css|(?:Css|Cond|Token|Look|Part|Recipe|Geometry)(?:\.[jt]s)?$/;

const cleaned = (id: string): string => id.replace(/[?#].*$/, "");

// A query that asks Vite for something other than the module: its text, its address, a worker.
const asset = /[?&](?:raw|url|inline|no-inline|worker|sharedworker)(?:[&=]|$)/;

// What the server says before a `prune` of style modules: when it sends it, by the clock `load`
// reads, and their ids, each with the time of the address a module that imports it again asks for
// it under.
const prunedEvent = "strict-css:pruned";

// The dev client: one <style> a style module's file, replaced when the module runs again, and one
// of the root's schemes, which a build's stylesheet holds.
//
// A file's rules stay for as long as the page holds one of the file's modules: Vite has a module
// for each address a file is imported under, `./box.css.ts` and `./box.css.ts?v=2`.
// A browser runs `./box.css.ts#icon` as one more module, of the code the server gave for the
// address without the fragment, and Chromium can give both the address of one. No `prune` tells
// of the second. It is known by its fragment or by an address that ran before, which no other
// module has, and the file's rules then stay until a reload.
// Vite's client applies a `prune` after the update whose modules it loads when the message comes.
// Where an edit moves an import from one module to another, the style module has by then run
// again for the second, under an address of the prune's time or a later one, and it stays. The
// update of an earlier edit can run after that one, so the latest time is kept.
// That update can also be sent after the `prune`, where another plugin's `hotUpdate` held it. Vite
// then gives the module the edit's time, older than the prune's, and makes it again: code made
// since the `prune` was sent stays, whatever the time of its address.
// Vite's time of a `prune` is later than that of each update it sent before. An update's own time
// is that of a `prune` another sender made, which the page takes whenever the module ran.
const devClientCode = (root: string): string => `const sheets = new Map();
const slot = Symbol.for("@kutur-kit/strict-css/compiled/1");
const listed = Symbol.for("@kutur-kit/strict-css/compiled-classes/1");
// The style modules of the \`prune\` being applied. Every page is told, so what one says of a module
// this page does not hold is gone with the next.
let told = { sent: 0, modules: [] };
let sent = 0;
let pruned = new Map();
let updated = 0;
const ran = new Set();
export const adopt = (id, css, classes, module, address, made) => {
  // With no document, as in Vitest and in a server render, the rules are kept for Sheet.css()
  // and what each class declares for Sheet.classes().
  if (typeof document === "undefined") {
    (globalThis[slot] ??= new Map()).set(id, css);
    (globalThis[listed] ??= new Map()).set(id, classes ?? []);
    return;
  }
  let sheet = sheets.get(id);
  if (!sheet) {
    const style = document.createElement("style");
    style.setAttribute("data-strict-css", id);
    document.head.append(style);
    sheet = { style, modules: new Map() };
    sheets.set(id, sheet);
  }
  if (module !== undefined) {
    const held = address.includes("#") || ran.has(address) ? address : module;
    const time = Number(new URL(address).searchParams.get("t") ?? 0);
    ran.add(address);
    const last = sheet.modules.get(held) ?? { time: 0, made: 0 };
    sheet.modules.set(held, { time: Math.max(last.time, time), made: Math.max(last.made, made) });
  }
  if (sheet.style.textContent !== css) sheet.style.textContent = css;
};
// A style module that no module imports any more takes its rules with it.
export const drop = (id, module) => {
  const sheet = sheets.get(id);
  const since = pruned.get(module);
  if (!sheet) return;
  // No word of the \`prune\` came before it: what the page still uses is not known.
  if (since === undefined) return;
  const last = sheet.modules.get(module);
  if (last?.made >= sent) return;
  if (since > updated && last?.time >= since) return;
  sheet.modules.delete(module);
  if (sheet.modules.size > 0) return;
  sheet.style.remove();
  sheets.delete(id);
};
if (import.meta.hot && typeof document !== "undefined") {
  import.meta.hot.on(${JSON.stringify(prunedEvent)}, (prune) => {
    told = prune;
  });
  import.meta.hot.on("vite:beforeUpdate", ({ updates }) => {
    updated = Math.max(updated, ...updates.map(({ timestamp }) => timestamp));
  });
  import.meta.hot.on("vite:beforePrune", () => {
    sent = told.sent;
    pruned = new Map(told.modules);
    told = { sent: 0, modules: [] };
  });
}
adopt("strict-css:schemes", ${JSON.stringify(root)});
`;

// The query of the address under which a page's style module watches another it was made from. An
// app cannot write it: a module it imports is never taken for one that is watched.
const watchedQuery = `?strict-css-watched=${randomUUID()}`;

// A module's text that may import a style module or an authoring module: all others are left
// unparsed.
const mayImport = /\.css\b|strict-css|\b(?:Css|Cond|Token|Look|Part|Recipe|Geometry)\b/;

// Vitest's hook for a plugin, as much of it as is used here: Vitest is no dependency of this
// package.
type CacheKeys = (
  generator: (context: {
    readonly id: string;
    readonly sourceCode: string;
  }) => string | false | undefined,
) => void;

interface VitestHooks {
  readonly configureVitest: (context: { readonly defineCacheKeyGenerator: CacheKeys }) => void;
}

interface DevModule {
  readonly module: Module;
  readonly code: string;
  readonly map: string;
  readonly css: string;
  /** What each class of the module's exports declares, for `Sheet.classes` where no page is. */
  readonly classes: ReadonlyArray<Listed>;
  readonly files: ReadonlyArray<string>;
}

interface Built {
  readonly shared: ReadonlyMap<string, string>;
  readonly compiled: Compiled;
  readonly assembled: Assembled;
  readonly modules: ReadonlyMap<
    string,
    { readonly code: string; readonly map: string; readonly files: ReadonlyArray<string> }
  >;
  /** The modules the walk could not read: a style module behind one is `NotScanned`. */
  readonly unread: ReadonlyArray<readonly [module: string, why: string]>;
  /** The stylesheet's file in the output, or `undefined` when another build wrote it. */
  readonly fileName: string | undefined;
  readonly href: string;
  /**
   * The statements the style modules made, each where it was made in its source: the runner runs
   * transformed code, so a place in the stack is read through the module's map (round c2: the
   * report named a line of the transformed module).
   */
  readonly statements: ReadonlyArray<{
    readonly by: string;
    readonly because: string;
    readonly at: Place | undefined;
  }>;
}

/** The short names of a build, by what each names: what another stylesheet may not declare. */
interface Short {
  readonly classes: ReadonlySet<string>;
  readonly customs: ReadonlySet<string>;
  readonly keyframes: ReadonlySet<string>;
  /** The rules values name: a font family, a counter style, a page, a fallback, a transition. */
  readonly rules: ReadonlySet<string>;
}

interface Imported {
  readonly source: string;
  /** The names taken: `*` for a namespace, `default`, or an export's name. */
  readonly names: ReadonlyArray<string>;
  /** An `import()`: it takes the module whole, at runtime. */
  readonly dynamic: boolean;
  /** `export { name } from`: the module hands the name on and reads nothing of it. */
  readonly handedOn?: boolean;
  /** `export * from`: the module hands on every export but the default. */
  readonly star?: boolean;
}

// The text of a string literal with nothing computed in it, or `undefined`.
const literal = (text: string): string | undefined =>
  /^(["'`])((?:(?!\1|\$\{)[^\\])*)\1$/.exec(text)?.[2];

// The imports of a module, read from its syntax: what a string or a comment holds is no import,
// and an `import()` of a module named by a literal is one.
const importsOf = (file: string, code: string): ReadonlyArray<Imported> => {
  // Vite has made JavaScript of the module; where another plugin left TypeScript, it parses too.
  const { module } = parseSync(file, code, { lang: file.endsWith("x") ? "tsx" : "ts" });

  return [
    ...module.staticImports.map((each) => ({
      source: each.moduleRequest.value,
      dynamic: false,
      names: each.entries.flatMap((entry) => {
        if (entry.isType) return [];

        if (entry.importName.kind === "NamespaceObject") return ["*"];

        return entry.importName.kind === "Default" ? ["default"] : (entry.importName.name ?? []);
      }),
    })),
    ...module.staticExports.flatMap((each) =>
      each.entries.flatMap((entry) => {
        if (entry.moduleRequest === null || entry.isType) return [];

        const source = entry.moduleRequest.value;

        if (entry.importName.kind === "Name") {
          return [{ source, dynamic: false, handedOn: true, names: [entry.importName.name ?? ""] }];
        }

        // `export * as name` makes a namespace of the module; `export *` hands on what it has.
        return entry.importName.kind === "All"
          ? [{ source, dynamic: false, names: ["*"] }]
          : [{ source, dynamic: false, star: true, names: [] }];
      }),
    ),
    ...module.dynamicImports.flatMap((each) => {
      const source = literal(code.slice(each.moduleRequest.start, each.moduleRequest.end));

      return source === undefined ? [] : [{ source, dynamic: true, names: [] }];
    }),
  ];
};

// The line of a file's source that names a module, counted from one.
const lineOf = (file: string, source: string): number | undefined => {
  try {
    const index = readFileSync(file, "utf8")
      .split("\n")
      .findIndex((text) => text.includes(`"${source}"`) || text.includes(`'${source}'`));

    return index < 0 ? undefined : index + 1;
  } catch {
    return undefined;
  }
};

/**
 * The plugin. Put it in the Vite config and in the Vitest config.
 *
 * @since 0.1.0
 * @category plugins
 */
export const strictCss = <const S extends ReadonlyArray<"light" | "dark"> = Schemes>(
  given: Omit<Options, "schemes"> & {
    readonly schemes?: S & Ordered<S>;
  } = {},
): Plugin => {
  const options = checkedOptions(given);
  const include = options.include ?? styleModule;
  const authoring = options.authoring ?? /\.(?:test|spec)\.[cm]?[jt]sx?$/;

  holdTo(options.engines ?? 0);

  const schemes = schemesOf(options.schemes);
  // The root's schemes alone, as dev serves them before any module.
  const rootSheet = render(empty(), hashed, rootScheme(schemes));

  let libraryNames: ReadonlyArray<string> = options.libraries ?? [];
  let known: ReadonlyArray<Library> = [];

  let config: ResolvedConfig | undefined;
  let watcher: ViteDevServer["watcher"] | undefined;
  let inner = false;
  let runtime: ManagedRuntime.ManagedRuntime<Evaluator | Host, never> | undefined;
  let libraries: Promise<ReadonlyArray<Library>> | undefined;
  let built: Promise<Built> | undefined;
  // What every module the dev server compiled has made, for as long as the server runs: a
  // module's own entries leave it when a file the module reads changes.
  const devStore = empty();
  let refusedSince = false;
  // By edited file: the style modules made from it, for the hot update that follows. Kept until
  // the file is edited again: the update of one file may be sent after another file's edit.
  const affected = new Map<string, ReadonlyArray<string>>();
  const dev = new Map<string, Promise<DevModule>>();
  const settled = new Map<string, DevModule>();
  // The style modules an edit withdrew from the store that have not run since: the next module
  // compiled runs them first, so a copy made in between meets their surfaces.
  const pending = new Set<string>();

  const resolved = (): ResolvedConfig => {
    if (config === undefined) throw new Error("strict-css: the plugin ran before Vite's config.");

    return config;
  };

  const hosted = (): ManagedRuntime.ManagedRuntime<Evaluator | Host, never> =>
    (runtime ??= ManagedRuntime.make(layer(resolved(), known, (file) => unlisted(file, true))));

  const closed = async (): Promise<void> => {
    const held = runtime;

    runtime = undefined;
    await held?.dispose();
  };

  // The refusals of the whole app's checks besides the one a build fails with: an error names
  // them all, as `strict-css check` lists them, so that one build shows each to fix.
  let besides: ReadonlyArray<Refusal> = [];

  // A refusal is thrown as the error a host prints: code, tag and sentence, with its place.
  const raised = (refusal: Refusal): Error => {
    const diagnostic = diagnose(refusal);
    // Where an import is refused: the importer's line, when its source says.
    const line = diagnostic.line ?? (Predicate.hasProperty(refusal, "line") ? refusal.line : 0);
    const others = besides.map((each) => printedLine(diagnose(each)));
    // One color of a theme is refused at every element that reads it: a line names the theme.
    const shared = sharedTheme([refusal, ...besides]);

    besides = [];

    const text = `${printedLine({ ...diagnostic, file: undefined })}${others.length === 0 ? "" : `\n\nThe whole app's checks refuse ${others.length} more:\n${others.join("\n")}`}${shared === undefined ? "" : `\n\n${shared}`}`;

    const error = Object.assign(new Error(text), {
      code: diagnostic.code,
      tag: diagnostic.tag,
      id: diagnostic.file,
      plugin: "strict-css",
    });

    if (diagnostic.file === undefined || !Predicate.isNumber(line) || line === 0) return error;

    return Object.assign(error, {
      loc: { file: diagnostic.file, line, column: diagnostic.column ?? 0 },
    });
  };

  const run = async <A>(effect: Effect.Effect<A, Refusal, Evaluator | Host>): Promise<A> => {
    const result = await hosted().runPromise(Effect.result(effect));

    if (Result.isFailure(result)) throw raised(result.failure);

    return result.success;
  };

  const libraryOf = (file: string): Library | undefined =>
    known.find(
      (each) =>
        file.startsWith(each.directory) &&
        !file.slice(each.directory.length).includes("node_modules/"),
    );

  // A file under node_modules is a style module only inside a library: another package's
  // *.css.js is its own business.
  const isStyle = (file: string): boolean =>
    include.test(file) && (!file.includes("/node_modules/") || libraryOf(file) !== undefined);

  // A dev server's style module watches the files it was made from: an edit of one invalidates
  // it. Vite records a watched file as an import of the module that watches it, and prunes a
  // module once nothing imports it. So a page's style module does not watch its own file that
  // way: it would import itself. And it watches another style module's under an address no module
  // of the page imports: a style module made from another does not import it. `hotUpdate` gives
  // Vite the watchers in place of the address. The address keeps the file in the module graph,
  // where Vitest's browser mode finds the tests to run again.
  // Vite watches a file outside the root only when it is told of it, and an address is no file:
  // the watcher is given the file.
  const watching = (
    context: {
      readonly addWatchFile: (id: string) => void;
      readonly environment: { readonly config: { readonly consumer: "client" | "server" } };
    },
    file: string,
    files: ReadonlyArray<string>,
  ): void => {
    for (const made of files) {
      if (context.environment.config.consumer !== "client" || !isStyle(made)) {
        context.addWatchFile(made);

        continue;
      }

      if (made !== file) context.addWatchFile(`${made}${watchedQuery}`);

      if (!made.startsWith(`${resolved().root}/`) && existsSync(made)) watcher?.add(made);
    }
  };

  // Vite tells a page the address of each module whose last importer dropped it. No hook reports
  // the message, so it is read where it is sent. The page is told first since when each style
  // module is stale. An address a style module is watched under is no module of the page, and is
  // taken out.
  // A module that refuses an update after it has run, by `hot.invalidate()`, makes Vite give the
  // style modules made from it the time of that update again. Where an import of one moved in
  // between, the module it moved to would ask for an address the page has run: no code would run,
  // and the page would take the `prune` sent before for the last word. A new time gives the import
  // an address of its own. The update keeps the old one, so a page that ran it draws nothing.
  const pruning = ({ hot, moduleGraph }: DevEnvironment): void => {
    const send = hot.send.bind(hot);

    hot.send = (first: HotPayload | string, data?: InferCustomEventPayload<string>): void => {
      if (Predicate.isString(first)) {
        send(first, data);

        return;
      }

      if (first.type === "update") {
        for (const { path: boundary, firstInvalidatedBy } of first.updates) {
          if (firstInvalidatedBy === undefined) continue;

          const module = moduleGraph.urlToModuleMap.get(boundary);

          // By Vite's clock, which can be ahead of `Date.now()`. Its importers keep their times.
          if (module?.id && isStyle(cleaned(module.id))) {
            moduleGraph.invalidateModule(module, new Set(module.importers), undefined, true);
          }
        }
      }

      if (first.type !== "prune") {
        send(first);

        return;
      }

      const paths = first.paths.filter((each) => !each.endsWith(watchedQuery));

      // A module that is imported still was pruned by another sender than Vite, which gives a
      // module it prunes a new time: the page drops it whenever it ran, so it is given no time.
      const since = paths.flatMap((each) => {
        const module = moduleGraph.urlToModuleMap.get(each);

        return module?.id && isStyle(cleaned(module.id))
          ? [[module.id, module.importers.size === 0 ? module.lastHMRTimestamp : 0] as const]
          : [];
      });

      if (since.length > 0) send(prunedEvent, { sent: performance.now(), modules: since });

      if (paths.length > 0) send({ ...first, paths });
    };
  };

  // A module `strict-css build` compiled, in a package the build was not told of: its classes
  // have that build's names and no rule in this one's stylesheet.
  // `whole` asks of any module of such a package: what a style module imports of it at build
  // time, a helper as much as a token, reads the compiled text.
  const unlisted = (file: string, whole = false): Refusal | undefined => {
    if ((!whole && !include.test(file)) || libraryOf(file) !== undefined) return undefined;

    const found = packageOf(path.dirname(file));

    if (found === undefined || found.directory === packageOf(resolved().root)?.directory) {
      return undefined;
    }

    const manifest = manifestOf(found);

    return existsSync(manifest) && file.startsWith(`${path.dirname(manifest)}${path.sep}`)
      ? new LibraryNotListed({ module: file, library: found.directory })
      : undefined;
  };

  const located = async (name: string): Promise<Library> => {
    const directory = installed(resolved().root, name);
    const found = directory === undefined ? undefined : packageOf(directory);

    if (directory === undefined || found === undefined) {
      throw raised(
        new ManifestInvalid({ file: name, issue: "the package is not installed from the root" }),
      );
    }

    const file = manifestOf(found);
    const sources = new Map<string, string>();

    // A library published as it was written has no manifest: its style modules run as they are.
    if (existsSync(file)) {
      const result = await Effect.runPromise(
        Effect.result(decodeManifest(file, readFileSync(file, "utf8"))),
      );

      if (Result.isFailure(result)) throw raised(result.failure);

      for (const module of result.success.modules) {
        const compiled = path.join(path.dirname(file), module);

        if (!existsSync(sourceOf(compiled))) {
          throw raised(new ManifestInvalid({ file, issue: `${sourceOf(module)} does not exist` }));
        }

        sources.set(compiled, sourceOf(compiled));
      }
    }

    return { name, directory: `${directory}${path.sep}`, sources };
  };

  const loaded = (): Promise<ReadonlyArray<Library>> =>
    (libraries ??= Promise.all(libraryNames.map((name) => located(name))).then((all) => {
      known = all;

      return all;
    }));

  const short = (
    from: Named extends infer N ? (N extends { from: infer F } ? F : never) : never,
  ): Named => {
    const given = Predicate.isString(options.names) ? {} : (options.names ?? {});

    // A key is a class's leading letters: a digit in the prefix would end it.
    if (!/^[a-z]*$/.test(given.prefix ?? "")) {
      throw new Error(
        `strict-css: names.prefix is lowercase letters, and ${JSON.stringify(given.prefix)} is not.`,
      );
    }

    return { names: "short", prefix: given.prefix ?? "", avoid: given.avoid ?? [], from };
  };

  // Dev and Vitest: a module is compiled when it is first asked for, with hashed names.
  const compiledDev = (file: string): Promise<DevModule> => {
    const held = dev.get(file);

    if (held !== undefined) return held;

    const made = (async (): Promise<DevModule> => {
      await loaded();

      const result = await run(
        Effect.gen(function* () {
          const host = yield* Host;
          const waiting = [...pending].filter((each) => each !== file);

          pending.clear();

          // What they refuse is theirs, refused where each is asked for: here they run for the
          // surfaces they make, and refuse nothing.
          for (const each of waiting) {
            yield* Effect.result(compile([each], { store: devStore, reach: () => new Set() }));
          }

          const compiled = yield* compile([file], {
            store: devStore,
            reach: () => new Set(host.files(file)),
          });

          // What the build refuses of an element by itself; the checks of the whole app read
          // every module together, and run in the build and `strict-css check`.
          yield* elementsHeld(compiled);
          const [first] = compiled.modules;

          const module = yield* first === undefined
            ? Effect.die("A compiled module is returned.")
            : Effect.succeed(first);

          const text = yield* printed(module, { rename: asIs });

          return {
            module,
            ...text,
            css: sheetOf(compiled.store, module.exports),
            classes: listedOf(compiled.store, module.exports),
            files: host.files(file),
          };
        }),
      );

      settled.set(file, result);

      return result;
    })();

    dev.set(file, made);
    // A refused module is asked for again once its file is fixed.
    made.catch(() => {
      dev.delete(file);
      refusedSince = true;
    });

    return made;
  };

  // The entries of every environment: a server build names the classes its client build has.
  const entriesOf = (): ReadonlyArray<string> => {
    const { root, environments } = resolved();
    const page = path.join(root, "index.html");

    return Object.values(environments).flatMap((environment) => {
      const { build, consumer } = environment;
      const input: unknown = build.rolldownOptions.input;

      const listed = Predicate.isString(input)
        ? [input]
        : Predicate.isObject(input) || Array.isArray(input)
          ? Object.values<unknown>(input).filter((each) => Predicate.isString(each))
          : [];

      const entry = build.lib === false ? [] : build.lib.entry;

      const library = Predicate.isString(entry)
        ? [entry]
        : Array.isArray(entry)
          ? entry
          : Object.values(entry ?? {});

      const stated = [...listed, ...(Predicate.isString(build.ssr) ? [build.ssr] : []), ...library];

      // A page's build with no input is of index.html.
      return stated.length === 0 && consumer === "client" && existsSync(page)
        ? [page]
        : stated.map((each) => path.resolve(root, each));
    });
  };

  // A build: every style module the entries reach is compiled before anything is bundled.
  const build = (server: boolean): Promise<Built> =>
    (built ??= (async (): Promise<Built> => {
      const { root, base, build: output } = resolved();

      await loaded();

      const given = Predicate.isString(options.names) ? undefined : options.names;
      const hashedNames = options.names === "hash";

      try {
        return await run(
          Effect.gen(function* () {
            const from =
              given?.from === undefined
                ? undefined
                : yield* readNames(
                    given.from,
                    existsSync(path.resolve(root, given.from))
                      ? readFileSync(path.resolve(root, given.from), "utf8")
                      : "",
                  );

            yield* server && !hashedNames && from === undefined
              ? Effect.fail(
                  new NamesMissing({ missing: "A server build run apart from its client build" }),
                )
              : Effect.void;

            const { reached, unread } = yield* walk(root, entriesOf(), isStyle);
            const always = (options.always ?? []).map((file) => path.resolve(root, file));
            // In the order a page runs them: modules that import each other in a circle are
            // entered where the page enters them.
            const ids = [...new Set([...reached, ...always])];

            const foreign = ids.flatMap((id) => unlisted(id) ?? []);

            yield* Effect.forEach(foreign, (refusal) => Effect.fail(refusal), { discard: true });

            const compiled = yield* compile(ids);

            // Contrast is a property of the whole app: every theme and every surface it makes.
            const [first, ...rest] = yield* appRefused(compiled, schemes);

            besides = rest;

            yield* first ?? Effect.void;

            const assembled = yield* assemble(
              compiled,
              hashedNames ? { names: "hash" } : short(from?.names),
              schemes,
            );

            // A names file names the stylesheet another build wrote: a dynamic property whose
            // initial value changed since has its name there, and the old value in that
            // stylesheet.
            yield* from === undefined ? Effect.void : stale(assembled.store, from.defaults);

            const host = yield* Host;

            const modules = new Map<
              string,
              { readonly code: string; readonly map: string; readonly files: ReadonlyArray<string> }
            >();

            // Name each expression by its contents. Lazy chunks can then load just their
            // own tables and checks. A watch rebuild cannot reuse a name for a different value.
            const shared = new Map<string, string>();

            const repeated = new Map<string, string>();

            const expressions = yield* hashedNames
              ? Effect.succeed([])
              : refusing(() =>
                  repeatedOf(
                    compiled.modules.map((module) => module.exports),
                    assembled.rename,
                  ),
                );

            for (const text of expressions) {
              const id =
                sharedPrefix + createHash("sha256").update(text).digest("base64url").slice(0, 22);

              repeated.set(text, id);
              shared.set(id, `export default ${text};`);
            }

            const rename = hashedNames
              ? asIs
              : {
                  ...assembled.rename,
                  share: (text: string) => repeated.get(text),
                };

            for (const module of compiled.modules) {
              modules.set(module.id, {
                ...(yield* printed(module, { rename })),
                files: host.files(module.id),
              });
            }

            const hash = createHash("sha256").update(assembled.css).digest("hex").slice(0, 8);
            const fileName = path.posix.join(output.assetsDir, `strict-${hash}.css`);
            const evaluator = yield* Evaluator;

            const statements = yield* Effect.forEach(statementsOf(compiled.store), (statement) => {
              const running = placeOf(statement.stack);

              return Effect.map(
                running === undefined ? Effect.undefined : evaluator.placed(running),
                (at) => ({ by: statement.by, because: statement.because, at }),
              );
            });

            return {
              compiled,
              assembled,
              shared,
              modules,
              unread,
              statements,
              fileName: from === undefined ? fileName : undefined,
              href: from?.href ?? `${base}${fileName}`,
            };
          }),
        );
      } finally {
        // The runner's server is for the scan alone.
        await closed();
      }
    })());

  const compiledOf = async (module: string, server: boolean) =>
    resolved().command === "build"
      ? (await build(server)).compiled.modules.find((each) => each.id === module)
      : (await compiledDev(module)).module;

  // What an ordinary module's import is refused for, if anything: an authoring module, or a
  // name a compiled style module does not have.
  const refusedImport = async (
    importer: {
      readonly file: string;
      readonly free: boolean;
      readonly server: boolean;
      readonly imported: Imported;
    },
    module: string,
  ): Promise<Refusal | undefined> => {
    const made = authoringOf(module);
    const line = () => lineOf(importer.file, importer.imported.source);

    if (made !== undefined && !importer.free) {
      return new AuthoringInBundle({
        importer: importer.file,
        authoring: made,
        dependency: importer.file.includes("/node_modules/"),
        line: line(),
      });
    }

    await loaded();

    if (!isStyle(module)) return undefined;

    // A module the scan missed has no exports here: it is refused where it is loaded.
    const compiled = await compiledOf(module, importer.server);

    if (compiled === undefined) return undefined;

    // An `import()` and an `export *` take the module whole, and what reads a name of it is
    // code no build follows: a view that imports the name from an index file, a property read
    // of the promise's value. So the module they take has nothing a compiled module lacks.
    const whole = importer.imported.dynamic
      ? "import()"
      : importer.imported.star === true
        ? "export *"
        : undefined;

    if (whole !== undefined) {
      const [first] = compiled.left;

      return first === undefined
        ? undefined
        : new BuildOnlyImport({
            importer: importer.file,
            module,
            imported: first[0],
            found: first[1],
            through: whole,
            line: line(),
          });
    }

    // A name handed on with `export { name } from` is refused as one imported: the module that
    // imports it from there is not read for it. A style module hands on what it likes, so an
    // index of contracts and tokens is itself a style module.
    const missing = importer.imported.names.find(
      (name) => name === "*" || !compiled.exports.some(([held]) => held === name),
    );

    return missing === undefined
      ? undefined
      : new BuildOnlyImport({
          importer: importer.file,
          module,
          imported: missing,
          found: compiled.left.find(([name]) => name === missing)?.[1],
          through: importer.imported.handedOn === true ? "export" : undefined,
          line: line(),
        });
  };

  // The first import of an ordinary module's text that is refused, if any.
  const refusedIn = async (
    code: string,
    id: string,
    server: boolean,
    resolve: (source: string) => Promise<string | undefined>,
  ): Promise<Refusal | undefined> => {
    const file = cleaned(id);
    // The package's own modules import each other, and a test may make a look.
    const free = isOwn(file) || authoring.test(file);

    // What a name resolves to decides whether it is a style module: an alias, a path with no
    // extension and a file the `include` option names say nothing in the name. So every import
    // of the app's own modules and of its libraries' is resolved. A module of another package
    // can name a style module only by a name that says so, and most say nothing: their text is
    // not parsed.
    const outside = file.includes("/node_modules/") && libraryOf(file) === undefined;

    if (outside ? !mayImport.test(code) : !/\bimport\b|\bexport\b/.test(code)) return undefined;

    for (const imported of importsOf(file, code)) {
      if (
        outside &&
        !/\.css\b/.test(imported.source) &&
        (free || !mayBeAuthoring.test(imported.source))
      ) {
        continue;
      }

      // Node's own modules are no file of the app.
      if (imported.source.startsWith("node:")) continue;

      const target = await resolve(imported.source);

      const refusal =
        target === undefined
          ? undefined
          : await refusedImport({ file, free, server, imported }, cleaned(target));

      if (refusal !== undefined) return refusal;
    }

    return undefined;
  };

  // A stylesheet's text as a browser reads its names: a comment is a space, a string and a URL
  // are nothing, and an escape is the character it stands for (`s\63` is `sc`).
  const bare = (css: string): string =>
    css
      .replaceAll(/\/\*[\s\S]*?\*\/|"[^"]*"|'[^']*'|url\([^)]*\)/g, " ")
      .replaceAll(/\\(?:([\dA-Fa-f]{1,6})\s?|([^\n]))/g, (_, hex?: string, other?: string) =>
        hex === undefined
          ? (other ?? "")
          : String.fromCodePoint(Number.parseInt(hex, 16) || 0xff_fd),
      );

  // Classes of a stylesheet's text, as its selectors name them.
  const classesIn = (css: string): ReadonlySet<string> =>
    new Set(Array.from(bare(css).matchAll(/\.(-?[A-Za-z_][\w-]*)/g), ([, name = ""]) => name));

  // A layer of this package's that a stylesheet names, in an `@layer` statement or a block, or
  // in the `layer()` of an `@import`: `sc`, `so`, or a layer inside one. An at-rule's name is
  // read in any case; a layer's is not.
  const layerIn = (css: string): string | undefined =>
    Array.from(
      bare(css).matchAll(/@layer\s+([^;{}]+)|\blayer\(\s*([^)]+)\)/gi),
      ([, names, imported]) => (names ?? imported ?? "").split(","),
    )
      .flat()
      .map((name) => name.trim())
      .find((name) => /^s[co](?:\.|$)/.test(name));

  // A short custom property or short keyframes of the build that a stylesheet declares too: a
  // declaration or an `@property` of the one, `@keyframes` of the other. Hashed names are of
  // their content, and are not looked for.
  const customIn = (
    css: string,
    short: Short,
  ): Pick<ConstructorParameters<typeof NameTaken>[0], "className" | "what"> | undefined => {
    const text = bare(css);

    const property = Array.from(
      text.matchAll(/(?:[;{]|^|@property)\s*(--[\w-]+)\s*[:{]/gi),
      ([, name = ""]) => name,
    ).find((name) => short.customs.has(name));

    if (property !== undefined) return { className: property, what: "custom property" };

    const frames = Array.from(
      text.matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)/gi),
      ([, name = ""]) => name,
    ).find((name) => short.keyframes.has(name));

    if (frames !== undefined) return { className: frames, what: "keyframes" };

    // A rule a value of the build names, declared again: a font family of `@font-face`, a
    // counter style, a page, a fallback of a position, a custom function and the name of a view
    // transition.
    const rule = [
      ...text.matchAll(/@(?:counter-style|position-try|page|function)\s+(-{0,2}[\w-]+)/gi),
      // A family is named in a string as often as not, and `bare` has no strings.
      ...Array.from(
        css
          .replaceAll(/\/\*[\s\S]*?\*\//g, " ")
          .matchAll(/font-family\s*:\s*(?:"([\w-]+)"|'([\w-]+)'|([\w-]+))\s*[;}]/gi),
        ([, double, single, plain]) => ["", double ?? single ?? plain ?? ""],
      ),
      ...text.matchAll(/::view-transition-[a-z-]+\(\s*([\w-]+)\s*\)/gi),
      // An element another stylesheet names would be animated by this build's rules: by its
      // transition's name, or by a class of transitions.
      ...text.matchAll(/view-transition-name\s*:\s*([\w-]+)/gi),
      ...text.matchAll(/::view-transition-[a-z-]+\(\s*[\w*-]*\.([\w-]+)/gi),
      ...Array.from(text.matchAll(/view-transition-class\s*:\s*([\w\s-]+)/gi), ([, names = ""]) =>
        names.trim().split(/\s+/),
      ).flatMap((names) => names.map((name) => ["", name])),
    ]
      .map(([, name = ""]) => name)
      .find((name) => short.rules.has(name));

    return rule === undefined ? undefined : { className: rule, what: "rule" };
  };

  // The short names a build gave, by what each names.
  const shortOf = (names: Assembled["names"]): Short => ({
    classes: new Set(Object.values(names?.classes ?? {})),
    customs: new Set([
      ...Object.values(names?.variables ?? {}),
      ...Object.values(names?.dynamics ?? {}),
    ]),
    keyframes: new Set(Object.values(names?.keyframes ?? {})),
    rules: new Set(Object.values(names?.rules ?? {})),
  });

  // What a stylesheet's text takes of this build's names, if anything.
  const takenBy = (
    css: string,
    short: Short,
  ): Omit<ConstructorParameters<typeof NameTaken>[0], "file"> | undefined => {
    const layer = layerIn(css);

    if (layer !== undefined) return { className: layer, layer: true };

    const className = [...classesIn(css)].find((name) => short.classes.has(name));

    return className === undefined ? customIn(css, short) : { className };
  };

  // What the first stylesheet of a bundle takes of this build's names: a layer of this
  // package's, under every naming, or a short class.
  const takenIn = (
    bundle: Readonly<
      Record<
        string,
        { readonly type: string; readonly fileName: string; readonly source?: unknown }
      >
    >,
    short: Short,
  ): ConstructorParameters<typeof NameTaken>[0] | undefined =>
    Object.values(bundle).flatMap((asset) => {
      if (asset.type !== "asset" || !asset.fileName.endsWith(".css")) return [];

      const taken = takenBy(String(asset.source), short);

      return taken === undefined ? [] : [{ ...taken, file: asset.fileName }];
    })[0];

  // The stylesheet's link, for a page of the build. A rule the page's own <style> has for a
  // short class would draw on the elements of this build that have the class.
  const link = async (html: string, file: string): Promise<Array<HtmlTagDescriptor>> => {
    if (inner || resolved().command !== "build") return [];

    const { href, assembled } = await build(false);
    const short = shortOf(assembled.names);

    const taken = Array.from(
      html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi),
      ([, css = ""]) => takenBy(css, short) ?? [],
    ).flat()[0];

    if (taken !== undefined) throw raised(new NameTaken({ ...taken, file }));

    return [{ tag: "link", attrs: { rel: "stylesheet", href }, injectTo: "head" }];
  };

  const loadVirtual = async (id: string, server: boolean): Promise<string | undefined> => {
    if (id === `\0${devClient}`) return devClientCode(rootSheet);

    if (id.startsWith(`\0${sharedPrefix}`) && resolved().command === "build") {
      return (await build(server)).shared.get(id.slice(1));
    }

    if (id === `\0${virtual}`) {
      const href =
        resolved().command === "build"
          ? (await build(server)).href
          : `${resolved().base}${sheetPath}`;

      return `export const href = ${JSON.stringify(href)};\n`;
    }

    return undefined;
  };

  const plugin: Plugin & VitestHooks = {
    name: "strict-css",
    sharedDuringBuild: true,

    // Vitest keeps a transformed module on disk by the module's own text. A compiled style
    // module is made from every file it imports, and an import of one is checked against what
    // it exports now: neither is kept.
    configureVitest(context) {
      context.defineCacheKeyGenerator(({ id, sourceCode }) =>
        include.test(cleaned(id)) || mayImport.test(sourceCode) ? false : undefined,
      );
    },

    config(given) {
      libraryNames = [
        ...new Set([...libraryNames, ...discovered(path.resolve(given.root ?? process.cwd()))]),
      ];

      // A library's style modules are served by this plugin, so the library is bundled and
      // transformed, never loaded as it was published. A compiled style module imports
      // `Drawing`: where this package is installed, Vite would find it only as a page loads a
      // style module, pre-bundle it then and reload the page, which Vitest on a cold cache takes
      // for a failure of the test. Linked, as in a workspace, it is served as source.
      return {
        resolve: { noExternal: [...libraryNames] },
        optimizeDeps: {
          exclude: [...libraryNames],
          include: isInstalled ? ["@kutur-kit/strict-css/Drawing"] : [],
        },
      };
    },

    configResolved(given) {
      config = given;
      inner = given.plugins.some((plugin) => plugin.name === innerName);

      if (!inner && given.command === "build") linked.set(given.root, link);

      // A bundle made with `build.lib` is read outside its build, which is where a short name
      // means nothing: an app that imported it gave its own looks the same names, and drew the
      // library's elements with its own rules.
      if (
        !inner &&
        given.command === "build" &&
        given.build.lib !== false &&
        options.names !== "hash"
      ) {
        throw new Error(
          'strict-css: build.lib makes a bundle that is read outside this build, and a short class name means nothing there. Set names: "hash" for a bundle a page links with its stylesheet. A library of style modules for an app that has this plugin is not made by the plugin: build it as it is written, then run `strict-css build dist`.',
        );
      }
    },

    configureServer(server) {
      if (inner) return;

      watcher = server.watcher;

      for (const environment of Object.values(server.environments)) {
        if (environment.config.consumer === "client") pruning(environment);
      }

      // The stylesheet of every module compiled so far, for a page rendered on the server.
      server.middlewares.use((request, response, next) => {
        if (cleaned(request.url ?? "") !== `${resolved().base}${sheetPath}`) {
          next();

          return;
        }

        response.setHeader("Content-Type", "text/css");
        response.setHeader("Cache-Control", "no-store");
        response.end([rootSheet, ...[...settled.values()].map((module) => module.css)].join("\n"));
      });

      // The audit's manifest of every module compiled so far, with hashed names as dev draws
      // them: `Audit.layerStatementsServer` reads it on each run, so a module compiled after the
      // test started is in it. A build serves none: its manifest is a file of its output.
      server.middlewares.use((request, response, next) => {
        if (cleaned(request.url ?? "") !== `${resolved().base}${statementsPath}`) {
          next();

          return;
        }

        const modules = [...settled.values()].map(({ module }) => module);

        response.setHeader("Content-Type", "application/json");
        response.setHeader("Cache-Control", "no-store");
        response.end(
          JSON.stringify(
            auditManifestOf({
              drawables: auditDrawablesIn(devStore, modules),
              store: devStore,
              definitions: definitionsOf(devStore),
              rename: (classes) => classes,
              naming: hashed,
              moduleName: (id) => auditModuleName(resolved().root, id),
              report: statementsOf(devStore).map(({ by, because }) => ({ by, because, at: null })),
              stylesheet: null,
            }),
          ),
        );
      });
    },

    async buildStart() {
      if (inner || resolved().command !== "build") return;

      await build(this.environment.config.consumer === "server");
    },

    async watchChange(id) {
      if (inner) return;

      // `vite build --watch`: the next build compiles the style modules again.
      if (resolved().command === "build") {
        built = undefined;

        return;
      }

      const file = cleaned(id);

      // What an earlier edit of the file left is not this edit's.
      affected.delete(file);

      if (runtime === undefined) return;

      const stale = [...settled.entries()].filter(([, module]) => module.files.includes(file));

      // After a refusal the runner holds modules that did not finish, of files this plugin was
      // not told: any edit runs them again.
      if (stale.length === 0 && !dev.has(file) && !refusedSince) return;

      refusedSince = false;
      affected.set(
        file,
        stale.map(([each]) => each),
      );

      dev.delete(file);

      for (const [each] of stale) {
        dev.delete(each);
        settled.delete(each);
      }

      // The modules that read the file run again, and what they made leaves the store: nothing
      // is compared with its earlier self. What every other module made stays, so a name the
      // edit gives a second content is refused as it is in a build.
      const again = await hosted().runPromise(
        Effect.gen(function* () {
          const host = yield* Host;
          const modules = host.rerun(file);

          yield* host.forget;

          return modules;
        }),
      );

      withdraw(devStore, again);
      withdrawSupports(again);

      for (const each of again) if (isStyle(each)) pending.add(each);
    },

    // An edit of a file a style module imports updates that style module in the page: its rules
    // change, and its importers too if its exports did.
    hotUpdate({ file, modules }) {
      if (inner) return undefined;

      const { moduleGraph } = this.environment;

      // Vite has a module for each address the page imports a style module under. One under `?v=`
      // that nothing imports is left out beside one that is imported: it would find no importer to
      // update and reload the page. An import under a fragment has no update of its own.
      const made = (affected.get(file) ?? []).flatMap((each) => {
        const all = [...(moduleGraph.getModulesByFile(each) ?? [])].filter(
          ({ id }) => id !== null && !id.endsWith(watchedQuery),
        );

        const isImported = all.some(
          ({ id, importers }) => importers.size > 0 && id?.includes("#") === false,
        );

        return all.filter(
          ({ id, importers }) => importers.size > 0 || !isImported || !/[?&]v=/.test(id ?? ""),
        );
      });

      const watched = modules.filter((module) => module.id?.endsWith(watchedQuery) === true);

      if (made.length === 0 && watched.length === 0) return undefined;

      // The style modules that watch the file, under whichever address the page imports them, in
      // place of the address they watch it under.
      return [
        ...new Set([
          ...modules.filter((module) => !watched.includes(module)),
          ...watched.flatMap((module) => [...module.importers]),
          ...made,
        ]),
      ];
    },

    resolveId(source, importer) {
      if (inner) return undefined;

      // What a style module watches, which Vite resolves as an import of its. A plugin can have
      // made it, with no file there: such a plugin knows a virtual module by the name an import
      // has, and need not know the `\0` one.
      if (
        source.endsWith(watchedQuery) ||
        (source.startsWith("\0") && importer !== undefined && isStyle(cleaned(importer)))
      ) {
        return source;
      }

      return source === virtual || source === devClient || source.startsWith(sharedPrefix)
        ? `\0${source}`
        : undefined;
    },

    async load(id) {
      if (inner) return undefined;

      if (id.startsWith(`\0${virtual}`)) {
        return loadVirtual(id, this.environment.config.consumer === "server");
      }

      // `./page.css.ts?v=2` is the style module still; `?raw` and `?url` are Vite's own.
      const file = cleaned(id);

      if (id.includes("\0") || asset.test(id.slice(file.length))) return undefined;

      await loaded();

      const refusal = unlisted(file);

      if (refusal !== undefined) throw raised(refusal);

      if (!isStyle(file)) return undefined;

      if (resolved().command === "build") {
        const made = await build(this.environment.config.consumer === "server");
        const module = made.modules.get(file);

        if (module === undefined) {
          throw raised(new NotScanned({ module: file, unread: made.unread }));
        }

        // What the module was made from: a change of any, under --watch, builds again.
        for (const source of module.files) this.addWatchFile(source);

        return { code: module.code, map: module.map };
      }

      const module = await compiledDev(file);

      watching(this, file, module.files);

      const stamp = JSON.stringify(
        createHash("sha256").update(module.code).digest("hex").slice(0, 12),
      );

      const adopting = (more: string): string =>
        `import { adopt as __strictCss, drop as __strictCssDrop } from ${JSON.stringify(devClient)};
__strictCss(${JSON.stringify(path.relative(resolved().root, file))}, ${JSON.stringify(module.css)}${more});
`;

      // A module that is not the page's brings its rules to `Sheet.css()` and what its classes
      // declare to `Sheet.classes()`: a test, a server.
      if (this.environment.config.consumer !== "client") {
        return {
          code: `${module.code}${adopting(`, ${JSON.stringify(module.classes)}`)}`,
          map: module.map,
        };
      }

      const { environment } = this;

      // Nothing imports the module, and what still uses its file is updated for itself: style
      // modules made from it, and its importers under another query. Were the module to invalidate
      // itself, Vite would find no importer to update and reload the page. It is to do so beside
      // an import under a fragment, which has no update of its own, and beside one under `?v=`,
      // where a page that imports the module by an address Vite cannot read has the edit by it.
      const alone =
        environment.mode === "dev" &&
        environment.moduleGraph.getModuleById(id)?.importers.size === 0 &&
        [...(environment.moduleGraph.getModulesByFile(file) ?? [])].some(
          ({ id: other, importers }) =>
            other !== null &&
            importers.size > 0 &&
            (other.endsWith(watchedQuery) || (id === file && !/#|[?&]v=/.test(other))),
        );

      const adopted = adopting(
        `, undefined, ${JSON.stringify(id)}, import.meta.url, ${performance.now()}`,
      );

      // The module brings its rules with it. It accepts its own update when its exports are
      // what they were, as after an edit of a token's default; otherwise its importers update.
      // Vite deletes a module's data with each `prune` of it, one that leaves its rules too.
      return {
        code: `${module.code}${adopted}if (import.meta.hot) {
  import.meta.hot.data.strictCss = ${alone ? "undefined" : stamp};
  import.meta.hot.accept(() => {
    if ((import.meta.hot.data?.strictCss ?? ${stamp}) !== ${stamp}) import.meta.hot.invalidate();
  });
  import.meta.hot.prune(() => __strictCssDrop(${JSON.stringify(path.relative(resolved().root, file))}, ${JSON.stringify(id)}));
}
`,
        map: module.map,
      };
    },

    // After Vite has made JavaScript of the module, so a type-only import is gone, and before it
    // reads the imports, so what is watched here is in its module graph.
    async transform(code, id) {
      const file = cleaned(id);

      if (inner || id.includes("\0") || !/\.[cm]?[jt]sx?$/.test(file)) return undefined;

      await loaded();

      if (isStyle(file)) {
        // Vite drops what `load` watches for a module it had not met before; said again here,
        // every file the module was made from invalidates it.
        watching(this, file, settled.get(file)?.files ?? []);

        return undefined;
      }

      const refusal = await refusedIn(
        code,
        id,
        this.environment.config.consumer === "server",
        async (source) => (await this.resolve(source, id, { skipSelf: true }))?.id,
      );

      if (refusal !== undefined) throw raised(refusal);

      return undefined;
    },

    // A build reads a module's imports again once every plugin has transformed it. Vite writes
    // `import.meta.glob` and an `import()` whose name is a template as imports of the files
    // they match, after `transform` above has run: a style module taken that way is taken
    // whole, as a literal `import()` and a namespace take it.
    async moduleParsed(info) {
      const file = cleaned(info.id);

      if (
        inner ||
        resolved().command !== "build" ||
        info.code === null ||
        info.id.includes("\0") ||
        !/\.[cm]?[jt]sx?$/.test(file) ||
        isStyle(file)
      ) {
        return;
      }

      const refusal = await refusedIn(
        info.code,
        info.id,
        this.environment.config.consumer === "server",
        async (source) => (await this.resolve(source, info.id, { skipSelf: true }))?.id,
      );

      if (refusal !== undefined) throw raised(refusal);
    },

    generateBundle: {
      order: "post",
      async handler(_, bundle) {
        if (inner || built === undefined) return;

        const { assembled, compiled, fileName, href, statements } = await built;

        if (fileName === undefined) return;

        // The stylesheet is the client's. A server build of the same app links it and holds none.
        if (this.environment.config.consumer !== "client" && resolved().builder !== undefined) {
          return;
        }

        // The layers have one name under every naming.
        const taken = takenIn(bundle, shortOf(assembled.names));

        if (taken !== undefined) throw raised(new NameTaken(taken));

        if (assembled.names !== undefined) {
          this.emitFile({
            type: "asset",
            fileName: ".vite/strict-css.json",
            source: namesFile(assembled.names, `${resolved().base}${fileName}`, assembled.store),
          });
        }

        // What the style modules state for the build's checks, by the classes an element drawn
        // with each look and recipe holds, and the report of the statements an author made in
        // place of a check, each with its reason and where it was made: the audit
        // (`@kutur-kit/strict-css/Audit`) checks a page against it. An asset under `.vite/`, which
        // no chunk, page or stylesheet names, so it costs the app nothing.
        const manifest = auditManifestOf({
          drawables: auditDrawablesIn(compiled.store, compiled.modules),
          store: assembled.store,
          definitions: definitionsOf(compiled.store),
          rename: assembled.rename.classes,
          naming: assembled.naming,
          moduleName: (id) => auditModuleName(resolved().root, id),
          report: statements.map(({ by, because, at }) => ({
            by,
            because,
            at:
              at === undefined
                ? null
                : `${path.relative(resolved().root, at.file)}:${at.line}:${at.column}`,
          })),
          stylesheet: href,
        });

        if (manifest.drawings.length > 0 || manifest.report.length > 0)
          this.emitFile({
            type: "asset",
            fileName: ".vite/strict-css-statements.json",
            source: `${JSON.stringify(manifest)}\n`,
          });

        const mapped = resolved().build.sourcemap !== false;

        if (mapped) {
          this.emitFile({
            type: "asset",
            fileName: `${fileName}.map`,
            source: sheetMap(
              path.posix.basename(fileName),
              assembled.css,
              compiled,
              assembled,
              // From the stylesheet's own directory, wherever the command was run.
              (id) =>
                path.relative(
                  path.dirname(path.resolve(resolved().root, resolved().build.outDir, fileName)),
                  id,
                ),
            ),
          });
        }

        // The file is written as it is: not through Vite's CSS pipeline, which would lower
        // light-dark() and change the bytes the budgets are of.
        this.emitFile({
          type: "asset",
          fileName,
          source: mapped
            ? `${assembled.css}\n/*# sourceMappingURL=${path.posix.basename(fileName)}.map */`
            : assembled.css,
        });
      },
    },

    transformIndexHtml: {
      order: "post",
      async handler(html, page) {
        // An instance Vite never gave a config: the one that has it answers for the page.
        if (config === undefined) {
          return (await linked.get(rootOf(page.filename))?.(html, page.filename)) ?? [];
        }

        return link(html, page.filename);
      },
    },

    async closeBundle() {
      if (resolved().command !== "build") await closed();
      else if (this.environment.config.consumer === "client") linked.delete(resolved().root);
    },

    async buildEnd() {
      if (resolved().command !== "build") await closed();
    },
  };

  return plugin;
};

/**
 * Whether an error a build threw is a refusal of this plugin, and which.
 *
 * @since 0.1.0
 * @category errors
 */
export const refusalOf = (cause: unknown): string | undefined => {
  if (isRefusal(cause)) return cause._tag;

  return Predicate.hasProperty(cause, "plugin") &&
    cause.plugin === "strict-css" &&
    Predicate.hasProperty(cause, "tag") &&
    Predicate.isString(cause.tag)
    ? cause.tag
    : undefined;
};
