// The fixture app (test/site) as tests build it: in place, or as a copy under test/.cases with
// some files written over, for a test that needs an app of its own. A copy is inside the
// package, so its modules import the package by name as an app does.
import type { PluginOption, Rollup } from "vite";

import { cp, mkdir, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { SourceMap } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Predicate } from "effect";
import { build, createBuilder } from "vite";

import { strictCss, type Options } from "../../src/Vite.ts";

export const appRoot = fileURLToPath(new URL("../site", import.meta.url));

const packageRoot = fileURLToPath(new URL("../..", import.meta.url));

const cases = fileURLToPath(new URL("../.cases", import.meta.url));

let made = 0;

/** A copy of the fixture app with `files` written over it. */
export const copied = async (
  name: string,
  files: Readonly<Record<string, string>> = {},
  // Another app of the tests' than the fixture: test/seal.
  from = appRoot,
): Promise<string> => {
  const root = path.join(cases, `${name}-${process.pid}-${made++}`);

  await cp(from, root, { recursive: true });
  // The package as an installed library finds it: a module under node_modules has no other way
  // to import it by name.
  await mkdir(path.join(root, "node_modules/@kutur-kit"), { recursive: true });
  await symlink(packageRoot, path.join(root, "node_modules/@kutur-kit/strict-css"));

  for (const [file, text] of Object.entries(files)) {
    const whole = path.join(root, file);

    await mkdir(path.dirname(whole), { recursive: true });
    await writeFile(whole, text);
  }

  return root;
};

/** Removes every copy this process made. */
export const cleared = async (): Promise<void> => {
  const all = await readdir(cases).catch(() => []);

  await Promise.all(
    all
      .filter((name) => name.includes(`-${process.pid}-`))
      .map((name) => rm(path.join(cases, name), { recursive: true, force: true })),
  );
};

/** The files of a build, by name, as text. */
export type Output = ReadonlyMap<string, string>;

/** The one file of a build whose name matches: its name and its text. */
export const named = (output: Output, pattern: RegExp): readonly [string, string] => {
  const found = [...output].find(([name]) => pattern.test(name));

  if (found === undefined) throw new Error(`The build wrote no file like ${String(pattern)}.`);

  return found;
};

/** The stylesheet the plugin wrote: its name and its text. */
export const sheet = (output: Output): readonly [string, string] =>
  named(output, /^assets\/strict-\w+\.css$/);

export const outputOf = (
  result: Rollup.RolldownOutput | ReadonlyArray<Rollup.RolldownOutput>,
): Output =>
  new Map(
    [result]
      .flat()
      .flatMap((each) => each.output)
      .map((file) => [file.fileName, file.type === "chunk" ? file.code : String(file.source)]),
  );

/** Builds an app's page, in memory. */
export const page = async (
  root: string,
  options: Options = {},
  more: {
    readonly plugins?: ReadonlyArray<PluginOption>;
    readonly sourcemap?: boolean;
    /** `resolve.alias` of the app's config, by name. */
    readonly alias?: Readonly<Record<string, string>>;
  } = {},
): Promise<Output> => {
  const result = await build({
    configFile: false,
    root,
    logLevel: "silent",
    resolve: { alias: { ...more.alias } },
    plugins: [strictCss(options), ...(more.plugins ?? [])],
    build: { write: false, minify: false, sourcemap: more.sourcemap ?? false },
  });

  if (!Array.isArray(result) && !("output" in result)) throw new Error("The build watches.");

  return outputOf(result);
};

/** The fixture's server entry, built: what test/site/server.ts exports. */
export interface Served {
  readonly render: () => Promise<string>;
  readonly href: string;
}

/** Whether a module is the fixture's server entry. */
export const isServed = (module: unknown): module is Served =>
  Predicate.hasProperty(module, "render") &&
  Predicate.isFunction(module.render) &&
  Predicate.hasProperty(module, "href") &&
  Predicate.isString(module.href);

/** Loads a built server entry. */
export const served = async (file: string): Promise<Served> => {
  const module: unknown = await import(file);

  if (!isServed(module)) throw new Error(`${file} is not the fixture's server entry.`);

  return module;
};

/** Builds an app's server entry alone, to `dist/server`, and returns the file. */
export const server = async (root: string, options: Options = {}): Promise<string> => {
  const outDir = path.join(root, "dist/server");

  await build({
    configFile: false,
    root,
    logLevel: "silent",
    plugins: [strictCss(options)],
    build: { ssr: "server.ts", outDir, minify: false },
  });

  return path.join(outDir, "server.js");
};

/** A page and its server entry, built as one app. */
export interface App {
  readonly client: Output;
  /** The built server entry's file. */
  readonly server: string;
}

/**
 * Builds an app's page and its server entry as one app, to `dist/client` and `dist/server`, or
 * with a `base` to the directory of that name under `dist`.
 */
export const both = async (
  root: string,
  options: Options = {},
  base = "/",
  // As an app ships: the runtime's names are a minifier's.
  minify = false,
): Promise<App> => {
  const out = base === "/" ? "dist/client" : `dist${base}`;

  const builder = await createBuilder({
    configFile: false,
    root,
    base,
    logLevel: "silent",
    plugins: [strictCss(options)],
    builder: {},
    environments: {
      client: { build: { outDir: out, minify } },
      ssr: { build: { outDir: "dist/server", ssr: "server.ts", minify } },
    },
  });

  await builder.buildApp();

  const client = path.join(root, out);
  const names = await readdir(client, { recursive: true, withFileTypes: true });

  const files = await Promise.all(
    names
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const whole = path.join(entry.parentPath, entry.name);

        return [path.relative(client, whole), await readFile(whole, "utf8")] as const;
      }),
  );

  return { client: new Map(files), server: path.join(root, "dist/server/server.js") };
};

/** What a build threw, as a plugin's refusal: its text and where it points. */
export interface Refused {
  readonly message: string;
  readonly file: string | undefined;
  readonly line: number | undefined;
}

export const refused = async <A>(run: () => Promise<A>): Promise<Refused> => {
  try {
    await run();
  } catch (cause) {
    const text = String(cause);
    const place = /\[plugin strict-css\] ([^\s:]+):(\d+):\d+/.exec(text);

    return {
      message: /SC\d{3} \w+: [^\n]*/.exec(text)?.[0] ?? text,
      file: place?.[1],
      line: place === null ? undefined : Number(place[2]),
    };
  }

  return { message: "nothing was refused", file: undefined, line: undefined };
};

interface Payload {
  readonly mappings: string;
}

const isPayload = (value: unknown): value is ConstructorParameters<typeof SourceMap>[0] & Payload =>
  Predicate.hasProperty(value, "mappings") && Predicate.isString(value.mappings);

/** Where a generated place of a source map's text points: the source and its line, from zero. */
export const pointed = (
  map: string,
  line: number,
  column: number,
): { readonly source: string; readonly line: number } | undefined => {
  const payload: unknown = JSON.parse(map);

  if (!isPayload(payload)) throw new Error("The text is no source map.");

  const entry = new SourceMap(payload).findEntry(line, column);

  return "originalSource" in entry
    ? { source: entry.originalSource, line: entry.originalLine }
    : undefined;
};
