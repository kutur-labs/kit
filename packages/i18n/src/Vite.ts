/**
 * The Vite plugin. It puts the modules that hold one locale's texts in a chunk of that locale,
 * writes a manifest of those chunks, and, in a build that serves one locale, leaves the other
 * locales' texts out.
 *
 * ```ts
 * // vite.config.ts
 * import { i18n } from "@kutur-kit/i18n/vite"
 *
 * export default defineConfig({
 *   plugins: [i18n({ locales: ["en", "pl"], default: "en" })],
 * })
 * ```
 *
 * A module holds one locale's texts if its name ends in the locale, as `home.pl.ts`, or if it
 * translates a catalog with `App.localeTranslations(catalog, "pl", ...)`.
 */

import type { ConfigEnv, EnvironmentOptions, Plugin, Rolldown } from "vite";

import * as Formatter from "effect/Formatter";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import {
  inheritanceClosure,
  pruneModule,
  readModule,
  translatedLocale,
} from "./internal/vite-prune.ts";
import { canonicalizeLocaleTag } from "./Locale.ts";

export {
  pruneSource,
  type PruneResult,
  type PruneRules,
  type PruneSourceOptions,
} from "./internal/vite-prune.ts";

/**
 * The locale a build serves: one for every environment, one for each environment by its name, or
 * a function of that name. An environment with none keeps every locale.
 */
export type ActiveLocale =
  | string
  | Readonly<Record<string, string | undefined>>
  | ((environmentName: string) => string | undefined);

export interface I18nViteOptions {
  /** The locales of the app's catalog services, as canonical BCP-47 tags. */
  readonly locales: ReadonlyArray<string>;
  /** The services' default locale. */
  readonly default: string;
  /**
   * The services' `inherits`. A build that serves `en-GB` must keep the texts of `en` if the first
   * inherits from the second.
   */
  readonly inherits?: Readonly<Record<string, string | undefined>> | undefined;
  /** The locale to keep. Left out, no text is pruned. */
  readonly locale?: ActiveLocale | undefined;
  /**
   * The names the app calls its catalog services by, such as `["App"]`. Left out, the plugin
   * recognizes calls by their method and locale keys, and does not prune the default texts of
   * `App.defineCatalog(...)` where `App` is imported. See `PruneRules.services`.
   */
  readonly services?: ReadonlyArray<string> | undefined;
  /** The module `pruned` is imported from. The default is `@kutur-kit/i18n/Catalog`. */
  readonly catalogModule?: string | undefined;
  /** Which modules the plugin reads, by path. The default is every JavaScript or TypeScript file. */
  readonly include?: RegExp | undefined;
  /** Which modules it leaves alone. The default is those in `node_modules`. */
  readonly exclude?: RegExp | undefined;
  /** Whether `vite dev` prunes too. The default is `false`. */
  readonly pruneInDev?: boolean | undefined;
  /** Whether server environments are pruned too. The default is `false`. */
  readonly pruneServer?: boolean | undefined;
  /**
   * Whether the modules of a locale that are loaded with `import()` go in one chunk for each
   * locale. The default is `true`. A library build is left as it is, as is an output with
   * `codeSplitting: false` or one of the options it replaces, such as `manualChunks`.
   */
  readonly splitChunks?: boolean | undefined;
  /**
   * Where the manifest is written, from the output directory, or `false` for none. The default is
   * `.vite/i18n-manifest.json`.
   */
  readonly manifest?: string | false | undefined;
}

const defaultManifest = ".vite/i18n-manifest.json";

// These guards run while Vite loads its config, before a build has any modules.
const isTexts = (value: unknown): value is ReadonlyArray<string> =>
  Array.isArray(value) && value.every(Predicate.isString);

const isTextMap = (value: unknown): value is Readonly<Record<string, string | undefined>> =>
  Predicate.isObject(value) &&
  !Predicate.isRegExp(value) &&
  Object.values(value).every((item) => item === undefined || Predicate.isString(item));

const isNonEmpty = (value: unknown): value is string =>
  Predicate.isString(value) && value.trim() !== "";

const isActiveLocale = (value: unknown): value is ActiveLocale =>
  Predicate.isString(value) || Predicate.isFunction(value) || isTextMap(value);

const optionTypes = {
  locales: [isTexts, "a list of BCP-47 locale tags"],
  default: [Predicate.isString, "one of the locales"],
  inherits: [isTextMap, "a record of a locale to the locale it inherits from"],
  locale: [
    isActiveLocale,
    "a locale, a record of an environment's name to a locale, or a function of that name",
  ],
  services: [isTexts, "a list of the names of catalog services"],
  catalogModule: [isNonEmpty, "the specifier of a module that exports pruned"],
  include: [Predicate.isRegExp, "one RegExp, tested against a module's path"],
  exclude: [Predicate.isRegExp, "one RegExp, tested against a module's path"],
  pruneInDev: [Predicate.isBoolean, "true or false"],
  pruneServer: [Predicate.isBoolean, "true or false"],
  splitChunks: [Predicate.isBoolean, "true or false"],
  manifest: [
    (value): value is string | false => value === false || isNonEmpty(value),
    "a path from the output directory, or false",
  ],
} as const satisfies {
  readonly [K in keyof I18nViteOptions]-?: readonly [
    (value: unknown) => value is NonNullable<I18nViteOptions[K]>,
    string,
  ];
};

const isOption = (name: string): name is keyof I18nViteOptions => Object.hasOwn(optionTypes, name);

const refuse = (reason: string): never => {
  throw new TypeError(`@kutur-kit/i18n: ${reason}`);
};

const checkLocales = (locales: ReadonlyArray<string>): void => {
  if (locales.length === 0) refuse("the option locales names no locale.");

  const seen = new Set<string>();

  for (const locale of locales) {
    const canonical = canonicalizeLocaleTag(locale);

    if (canonical === undefined) {
      refuse(`the option locales has ${JSON.stringify(locale)}, which is not a BCP-47 locale tag.`);
    } else if (canonical !== locale) {
      refuse(
        `the option locales has ${JSON.stringify(locale)}. Write it as ${JSON.stringify(canonical)}.`,
      );
    }

    if (seen.has(locale)) refuse(`the option locales has ${JSON.stringify(locale)} twice.`);

    seen.add(locale);
  }
};

const checkInherits = ({
  default: defaultLocale,
  inherits = {},
  locales,
}: I18nViteOptions): void => {
  for (const [source, target] of Object.entries(inherits)) {
    if (target === undefined) continue;

    for (const locale of [source, target]) {
      if (!locales.includes(locale)) {
        refuse(`the option inherits has ${JSON.stringify(locale)}, which is not in locales.`);
      }
    }

    if (source === defaultLocale) {
      refuse(`the default locale ${JSON.stringify(source)} cannot inherit from another.`);
    }

    // A chain ends at a locale that inherits from none. One that does not has a cycle.
    const last = [...inheritanceClosure(source, inherits)].at(-1);

    if (last !== undefined && Object.hasOwn(inherits, last) && inherits[last] !== undefined) {
      refuse(`the option inherits has a cycle at ${JSON.stringify(source)}.`);
    }
  }
};

// What a function answers is checked when an environment asks it.
const checkLocale = ({ locale: given, locales }: I18nViteOptions): void => {
  if (Predicate.isString(given) && !locales.includes(given)) {
    refuse(`the option locale is ${JSON.stringify(given)}, which is not in locales.`);
  }

  if (!isTextMap(given)) return;

  for (const [environment, locale] of Object.entries(given)) {
    if (locale !== undefined && !locales.includes(locale)) {
      refuse(
        `the option locale gives the environment ${JSON.stringify(environment)} ${JSON.stringify(locale)}, which is not in locales.`,
      );
    }
  }
};

// Options that are not what the plugin reads are refused where the plugin is made, by name.
const checkOptions = (options: I18nViteOptions): void => {
  if (!Predicate.isObject(options)) refuse("the plugin takes an object of options.");

  for (const [name, given] of Object.entries(options)) {
    if (!isOption(name)) {
      refuse(
        `the plugin has no option ${JSON.stringify(name)}. Its options are ${Object.keys(optionTypes).join(", ")}.`,
      );

      continue;
    }

    const [accepts, what] = optionTypes[name];

    if (given !== undefined && !accepts(given)) {
      refuse(`the option ${name} is ${what}, and was given ${Formatter.format(given)}.`);
    }
  }

  for (const name of ["locales", "default"] as const) {
    if (options[name] === undefined) refuse(`the option ${name} is missing.`);
  }

  checkLocales(options.locales);

  if (!options.locales.includes(options.default)) {
    refuse(`the option default is ${JSON.stringify(options.default)}, which is not in locales.`);
  }

  checkInherits(options);

  checkLocale(options);
};

const cleanId = (id: string): string => id.replace(/[?#].*$/, "");

const chunkName = (locale: string): string => `i18n-${locale.toLowerCase()}`;

// The locale a file is named for: `pl` of `home.pl.ts`, and none of `home.plan.ts`.
const namedLocale = (id: string, locales: ReadonlyArray<string>): string | undefined => {
  const segment = /\.([^./\\]+)\.[cm]?[jt]sx?$/i.exec(cleanId(id))?.[1]?.toLowerCase();

  return segment === undefined
    ? undefined
    : locales.find((locale) => locale.toLowerCase() === segment);
};

// What one environment's build found in its modules.
interface Findings {
  /** The locale of each module that translates a catalog, by path. */
  readonly translations: Map<string, string>;
  /** The modules of a locale that something imports statically, by id. */
  readonly eager: Set<string>;
}

const noFindings = (): Findings => ({ translations: new Map(), eager: new Set() });

// A build of several environments resolves its config once for each, and a config file makes a
// plugin anew each time. Vite then runs the hooks of the first instance (`sharedDuringBuild`) with
// the chunk groups of a later one, so the instance that reads the modules hands its findings to
// the groups of the config it runs with.
interface Link {
  findings: Findings;
}

// Registered, since a config file that bundles this module has a copy of it at each evaluation.
const linkKey: unique symbol = Symbol.for("@kutur-kit/i18n/Vite/Link/1");

interface LocaleTest {
  (id: string): boolean;
  readonly [linkKey]: Link;
}

const isLocaleTest = (test: Rolldown.CodeSplittingGroup["test"]): test is LocaleTest =>
  Predicate.isFunction(test) && Object.hasOwn(test, linkKey);

type Outputs = Rolldown.OutputOptions | ReadonlyArray<Rolldown.OutputOptions> | undefined;

const isOutputs = (outputs: Outputs): outputs is ReadonlyArray<Rolldown.OutputOptions> =>
  Array.isArray(outputs);

const groupsOf = (output: Rolldown.OutputOptions): ReadonlyArray<Rolldown.CodeSplittingGroup> =>
  Predicate.isObject(output.codeSplitting) ? (output.codeSplitting.groups ?? []) : [];

const linkGroups = (outputs: Outputs, findings: Findings): void => {
  for (const output of isOutputs(outputs) ? outputs : [outputs ?? {}]) {
    for (const { test } of groupsOf(output)) {
      if (isLocaleTest(test)) test[linkKey].findings = findings;
    }
  }
};

// Rolldown ignores its older options where `codeSplitting` is set, so an output that has one of
// them is left as it is, as is one that has a single file.
const olderOptions = ["manualChunks", "advancedChunks", "inlineDynamicImports"];

const isSplit = (output: Rolldown.OutputOptions): boolean =>
  output.codeSplitting !== false &&
  output.format !== "iife" &&
  output.format !== "umd" &&
  !Object.entries(output).some(
    ([name, value]) => value !== undefined && olderOptions.includes(name),
  );

const withGroups = (
  output: Rolldown.OutputOptions,
  groups: ReadonlyArray<Rolldown.CodeSplittingGroup>,
): Rolldown.OutputOptions =>
  isSplit(output)
    ? {
        ...output,
        codeSplitting: {
          ...(Predicate.isObject(output.codeSplitting) ? output.codeSplitting : undefined),
          groups: [...groupsOf(output), ...groups],
        },
      }
    : output;

/** The chunks of each locale, as the build writes them to its output directory. */
export interface I18nManifest {
  readonly version: 1;
  readonly locales: ReadonlyArray<string>;
  readonly default: string;
  /** The one locale the build serves, if it was pruned to one. */
  readonly activeLocale?: string;
  /**
   * The JavaScript files that hold a locale's texts, or those it inherits, from the output
   * directory. A locale whose texts are in no chunk has an empty list.
   */
  readonly chunks: Readonly<Record<string, ReadonlyArray<string>>>;
}

const ManifestJson = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.Literal(1),
    locales: Schema.Array(Schema.String),
    default: Schema.String,
    activeLocale: Schema.optionalKey(Schema.String),
    chunks: Schema.Record(Schema.String, Schema.Array(Schema.String)),
  }),
);

const decodeManifest = Schema.decodeResult(ManifestJson);

/** Reads the manifest a build wrote. It throws a `TypeError` for any other text. */
export const parseManifest = (raw: string): I18nManifest => {
  const manifest = decodeManifest(raw);

  return Result.isSuccess(manifest)
    ? manifest.success
    : refuse(`this is not an i18n manifest. ${manifest.failure.message}`);
};

export interface PreloadPathsOptions {
  /** Vite's `base`, a path or a URL. The default is `/`. */
  readonly base?: string;
}

/** The addresses of the chunks that hold a locale's texts. */
export const preloadPaths = (
  manifest: I18nManifest,
  locale: string,
  options: PreloadPathsOptions = {},
): ReadonlyArray<string> => {
  const base = options.base ?? "/";
  const prefix = base === "" ? "" : `${base.replace(/\/+$/, "")}/`;
  const files = Object.hasOwn(manifest.chunks, locale) ? manifest.chunks[locale] : undefined;

  return (files ?? []).map((file) => prefix + file.replace(/^\/+/, ""));
};

const entities = new Map([
  ["&", "&amp;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
  ["<", "&lt;"],
  [">", "&gt;"],
]);

const escapeAttribute = (value: string): string =>
  value.replaceAll(/[&"'<>]/g, (character) => entities.get(character) ?? character);

export interface PreloadHtmlOptions extends PreloadPathsOptions {
  /** The nonce of the page's Content-Security-Policy. */
  readonly nonce?: string;
}

/** The `<link rel="modulepreload">` tags of a locale's chunks, one on a line. */
export const preloadHtml = (
  manifest: I18nManifest,
  locale: string,
  options: PreloadHtmlOptions = {},
): string => {
  const nonce = options.nonce === undefined ? "" : ` nonce="${escapeAttribute(options.nonce)}"`;

  return preloadPaths(manifest, locale, options)
    .map((href) => `<link rel="modulepreload" href="${escapeAttribute(href)}"${nonce}>`)
    .join("\n");
};

export interface LocaleEnvironmentsOptions {
  readonly locales: ReadonlyArray<string>;
  /** The client's entry, or its entries by name. */
  readonly input: string | Readonly<Record<string, string>>;
  /** The directory that gets a directory for each locale. The default is `dist/client`. */
  readonly outDir?: string;
  /**
   * The name of a locale's environment. Vite takes letters, digits, `_` and `$`. The default is
   * `client_` and the locale, with `_` for `-`: `client_en_GB`.
   */
  readonly envName?: (locale: string) => string;
}

/**
 * A client environment for each locale, for Vite's `environments`. Give the plugin's `locale`
 * option the same names, so each environment is pruned to its own.
 *
 * ```ts
 * export default defineConfig({
 *   builder: {},
 *   environments: localeEnvironments({ locales: ["en", "pl"], input: "src/client.ts" }),
 *   plugins: [
 *     i18n({
 *       locales: ["en", "pl"],
 *       default: "en",
 *       services: ["App"],
 *       locale: { client_en: "en", client_pl: "pl" },
 *     }),
 *   ],
 * })
 * ```
 */
export const localeEnvironments = (
  options: LocaleEnvironmentsOptions,
): Record<string, EnvironmentOptions> => {
  const { envName = (locale) => `client_${locale.replaceAll("-", "_")}`, input, locales } = options;
  const root = (options.outDir ?? "dist/client").replace(/\/+$/, "");
  const environments = new Map<string, EnvironmentOptions>();

  // Canonical tags name no parent directory and differ by more than their case, so no two locales
  // write to one directory on a file system that ignores case.
  checkLocales(locales);

  for (const locale of locales) {
    const name = envName(locale);

    if (!/^[\w$]+$/.test(name)) {
      refuse(
        `the environment of ${JSON.stringify(locale)} is ${JSON.stringify(name)}. Its name takes letters, digits, _ and $.`,
      );
    }

    if (environments.has(name)) refuse(`two locales have the environment ${JSON.stringify(name)}.`);

    environments.set(name, {
      consumer: "client",
      build: {
        outDir: `${root}/${locale}`,
        rolldownOptions: { input: Predicate.isString(input) ? input : { ...input } },
      },
    });
  }

  return Object.fromEntries(environments);
};

interface PluginEnvironment {
  readonly name: string;
  readonly config: { readonly consumer: "client" | "server" };
}

// A word every call the plugin reads has. Most modules have none, and are not parsed.
const authoring =
  /\b(?:message|catalog|defineCatalog|assembleCatalog|localizedModule|localeTranslations)\b/;

/**
 * Splits, prunes and lists the texts of an app's locales.
 *
 * Pruned modules get no source map of their own, so their lines are off by the import the plugin
 * adds.
 */
export const i18n = (options: I18nViteOptions): Plugin => {
  checkOptions(options);

  const { locales, pruneInDev = false, pruneServer = false, splitChunks = true } = options;
  const include = options.include ?? /\.[cm]?[jt]sx?$/;
  const exclude = options.exclude ?? /[\\/]node_modules[\\/]/;
  const manifestFile = options.manifest ?? defaultManifest;
  const byEnvironment = new Map<string, Findings>();
  let isBuild = false;

  const findingsOf = (environment: string): Findings => {
    const findings = byEnvironment.get(environment) ?? noFindings();
    byEnvironment.set(environment, findings);

    return findings;
  };

  // `search` starts at the beginning whatever an expression's `lastIndex`, as `test` does not.
  const isRead = (id: string): boolean => {
    const file = cleanId(id);

    return !id.startsWith("\0") && file.search(include) !== -1 && file.search(exclude) === -1;
  };

  // A package's `index.es.js` or `index.it.js` is a module format or a short name, and no locale.
  const localeOf = (id: string, findings: Findings): string | undefined =>
    isRead(id) ? (findings.translations.get(cleanId(id)) ?? namedLocale(id, locales)) : undefined;

  const activeLocale = (environment: string): string | undefined => {
    const { locale: given } = options;

    const locale = Predicate.isFunction(given)
      ? given(environment)
      : Predicate.isObject(given)
        ? Object.hasOwn(given, environment)
          ? given[environment]
          : undefined
        : given;

    if (locale !== undefined && !locales.includes(locale)) {
      throw new Error(
        `@kutur-kit/i18n: the option locale gives the environment ${JSON.stringify(environment)} ${JSON.stringify(locale)}, which is not in locales: ${locales.join(", ")}.`,
      );
    }

    return locale;
  };

  // The locale to prune an environment to, if it is pruned.
  const prunedTo = ({ config, name }: PluginEnvironment): string | undefined => {
    const skipped = (!isBuild && !pruneInDev) || (config.consumer === "server" && !pruneServer);

    return skipped ? undefined : activeLocale(name);
  };

  // The group of each locale takes no dependencies with it. With them, as Rolldown's groups do by
  // default, the first locale's chunk would hold the i18n runtime and Effect, and every visitor
  // would load its texts.
  const localeGroups = (environment: string): Array<Rolldown.CodeSplittingGroup> => {
    const link: Link = { findings: findingsOf(environment) };

    return locales.map((locale) => {
      const test: LocaleTest = Object.assign(
        (id: string): boolean =>
          localeOf(id, link.findings) === locale && !link.findings.eager.has(id),
        { [linkKey]: link },
      );

      return {
        name: chunkName(locale),
        test,
        minSize: 0,
        priority: 20,
        includeDependenciesRecursively: false,
      };
    });
  };

  // The modules of a locale that are loaded with the module that imports them. Such a module stays
  // with its importer: every visitor loads it, and in a chunk of its own it could run before the
  // service it calls, since that chunk and its importer's would import each other.
  const findEager = (
    findings: Findings,
    ids: Iterable<string>,
    infoOf: (id: string) => Rolldown.ModuleInfo | null,
  ): void => {
    const pending: Array<readonly [id: string, locale: string]> = [];

    const isLoose = (id: string, locale: string): boolean => {
      const info = infoOf(id);

      return (
        info === null ||
        info.isEntry ||
        info.importers.some((importer) => localeOf(importer, findings) !== locale)
      );
    };

    for (const id of ids) {
      const locale = localeOf(id, findings);

      if (locale !== undefined && isLoose(id, locale)) pending.push([id, locale]);
    }

    for (const [id, locale] of pending) {
      if (findings.eager.has(id)) continue;

      findings.eager.add(id);

      for (const imported of infoOf(id)?.importedIds ?? []) {
        if (localeOf(imported, findings) === locale) pending.push([imported, locale]);
      }
    }
  };

  // The locales a chunk holds texts of.
  const localesOf = (chunk: Rolldown.OutputChunk, findings: Findings): ReadonlyArray<string> => {
    const found = locales.filter((locale) => chunk.name === chunkName(locale));

    for (const id of chunk.moduleIds) {
      const locale = localeOf(id, findings);

      // A module whose exports are all unused is listed with no code of it left.
      if (locale !== undefined && chunk.modules[id]?.renderedLength !== 0) found.push(locale);
    }

    return found;
  };

  const chunksOf = (bundle: Rolldown.OutputBundle, findings: Findings): I18nManifest["chunks"] => {
    const found = new Map(locales.map((locale) => [locale, new Set<string>()]));

    for (const item of Object.values(bundle)) {
      if (item.type !== "chunk") continue;

      for (const locale of localesOf(item, findings)) found.get(locale)?.add(item.fileName);
    }

    // A visitor of a locale that inherits loads its parent's texts too.
    return Object.fromEntries(
      locales.map((locale) => {
        const sources = [...inheritanceClosure(locale, options.inherits)];

        return [
          locale,
          [...new Set(sources.flatMap((source) => [...(found.get(source) ?? [])]))].sort(),
        ];
      }),
    );
  };

  return {
    name: "@kutur-kit/i18n",
    sharedDuringBuild: true,

    configEnvironment(
      name: string,
      config: EnvironmentOptions,
      _env: ConfigEnv,
    ): EnvironmentOptions | undefined {
      // Vite fills in the consumer after this hook: every environment but `client` is a server's.
      const consumer = config.consumer ?? (name === "client" ? "client" : "server");

      if (!splitChunks || consumer === "server" || Boolean(config.build?.lib)) return undefined;

      const output: Outputs = config.build?.rolldownOptions?.output;
      const groups = localeGroups(name);

      if (isOutputs(output)) {
        // Vite joins two lists, so a list returned here would add outputs to the app's.
        config.build = {
          ...config.build,
          rolldownOptions: {
            ...config.build?.rolldownOptions,
            output: output.map((one) => withGroups(one, groups)),
          },
        };

        return undefined;
      }

      // For the same reason the app's own groups stay, and come first.
      return isSplit(output ?? {})
        ? { build: { rolldownOptions: { output: { codeSplitting: { groups } } } } }
        : undefined;
    },

    configResolved(config) {
      isBuild = config.command === "build";
    },

    transform(code, id) {
      if (!isRead(id)) return undefined;

      const file = cleanId(id);
      const { translations } = findingsOf(this.environment.name);
      translations.delete(file);

      if (!authoring.test(code)) return undefined;

      const facts = readModule(file, code, options.catalogModule);

      if (facts === undefined) return undefined;

      const translated = translatedLocale(facts, locales);

      if (translated !== undefined) translations.set(file, translated);

      const locale = prunedTo(this.environment);

      if (locale === undefined) return undefined;

      const result = pruneModule(code, facts, {
        locale,
        locales,
        defaultLocale: options.default,
        inherits: options.inherits,
        services: options.services,
        catalogModule: options.catalogModule,
        annotate: true,
      });

      return result.changed ? { code: result.code, map: null } : undefined;
    },

    buildEnd(error) {
      if (error !== undefined) return;

      const { config, name } = this.environment;
      const findings = findingsOf(name);
      findings.eager.clear();
      findEager(findings, this.getModuleIds(), (id) => this.getModuleInfo(id));
      linkGroups(config.build.rolldownOptions.output, findings);
    },

    generateBundle(_outputOptions, bundle) {
      const { environment } = this;

      if (manifestFile === false || environment.config.consumer === "server") return;

      const active = prunedTo(environment);
      const chunks = chunksOf(bundle, findingsOf(environment.name));

      const manifest: I18nManifest =
        active === undefined
          ? { version: 1, locales, default: options.default, chunks }
          : { version: 1, locales, default: options.default, activeLocale: active, chunks };

      this.emitFile({
        type: "asset",
        fileName: manifestFile,
        source: `${JSON.stringify(manifest, undefined, 2)}\n`,
      });
    },
  };
};
