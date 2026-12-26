// How the plugin runs a style module: in the module runner of a Vite server of its own, made
// from the app's config file, root and mode, so aliases, `define`, `.env` files and the app's
// other plugins are the build's. The server listens on nothing and watches nothing.
//
// The app's config is loaded a second time for it. This plugin finds itself in that server by the
// plugin named below, and does nothing there: style modules run as the modules they are.

import type { ESTree, InlineConfig, ResolvedConfig, RunnableDevEnvironment } from "vite";

import { AsyncLocalStorage } from "node:async_hooks";
import { readFile } from "node:fs/promises";
import { SourceMap, type SourceMapPayload } from "node:module";
import path from "node:path";

import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import {
  createRunnableDevEnvironment,
  createServer,
  isRunnableDevEnvironment,
  loadConfigFromFile,
  mergeConfig,
  parseSync,
  type Plugin,
  type PluginOption,
} from "vite";
import {
  ESModulesEvaluator,
  type EvaluatedModuleNode,
  type ModuleRunnerContext,
} from "vite/module-runner";

import { Evaluator, placeOf, thrown, type Library, type Place } from "./compiler.ts";
import { NotKept, type Refusal } from "./errors.ts";
import { ran, runningBy } from "./makers.ts";
import { exportsOf, isHolder } from "./serialize.ts";

/** The plugin that marks the server style modules run in. */
export const innerName = "strict-css:runner";

// Whether a module's own text exports the name `then`. Vite's runner awaits a module where
// another imports it, and a promise resolved with a module that exports `then` calls it: the
// importer would be given what the function gave, or wait for ever. Read from the text, since
// running the module is what goes wrong.
const exportsThen = (file: string, code: string): boolean => {
  if (!/\bexport\b[\s\S]*\bthen\b/.test(code)) return false;

  // Vite has made JavaScript of the module; where another plugin left TypeScript, it parses too.
  const { module } = parseSync(file, code, { lang: file.endsWith("x") ? "tsx" : "ts" });

  return module.staticExports.some((each) =>
    each.entries.some((entry) => entry.exportName.name === "then"),
  );
};

const isNode = (value: unknown): value is ESTree.Node =>
  Predicate.hasProperty(value, "type") && Predicate.isString(value.type);

const isGlob = (node: ESTree.Node): node is ESTree.CallExpression =>
  node.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  !node.callee.computed &&
  node.callee.object.type === "MetaProperty" &&
  node.callee.object.meta.name === "import" &&
  node.callee.object.property.name === "meta" &&
  node.callee.property.type === "Identifier" &&
  node.callee.property.name === "glob";

// A module's text with every `import.meta.glob` pattern that starts with `**` read from the
// app's root, or `undefined` where it has none. A build reads such a pattern from the root: Vite
// bundles `**/*.md` as it bundles `/**/*.md`. Where it serves a module, as this server does,
// Vite gives the pattern to its file search with no folder, and the search starts at the root of
// the file system: the walk of an app that has one waited for every file of the disk to be read.
// A pattern after `!` takes files away and starts no search.
const rooted = (file: string, code: string): string | undefined => {
  if (!code.includes("import.meta.glob") || !code.includes("**")) return undefined;

  const { program } = parseSync(file, code, { lang: file.endsWith("x") ? "tsx" : "ts" });
  // Where each such pattern's text starts, past its quote.
  const starts: Array<number> = [];

  const pattern = (node: ESTree.Node | null | undefined): void => {
    const text =
      node?.type === "Literal"
        ? node.value
        : node?.type === "TemplateLiteral" && node.expressions.length === 0
          ? node.quasis[0]?.value.raw
          : undefined;

    if (node != null && Predicate.isString(text) && text.startsWith("**")) {
      starts.push(node.start + 1);
    }
  };

  const visit = (node: ESTree.Node): void => {
    if (isGlob(node)) {
      const [first] = node.arguments;

      for (const each of first?.type === "ArrayExpression" ? first.elements : [first]) {
        pattern(each);
      }
    }

    const values: ReadonlyArray<unknown> = Object.values(node);

    for (const value of values) {
      const children: ReadonlyArray<unknown> = Array.isArray(value) ? value : [value];

      for (const child of children) if (isNode(child)) visit(child);
    }
  };

  visit(program);

  return starts.length === 0
    ? undefined
    : [...starts]
        .sort((one, other) => other - one)
        .reduce((text, start) => `${text.slice(0, start)}/${text.slice(start)}`, code);
};

// The module whose body is running, through every await of it: a module's imports run inside
// it, each as itself. One for every server this copy of the plugin starts; the realm keeps a
// reader for each copy loaded (`runningBy`).
const bodies = new AsyncLocalStorage<string>();

runningBy(() => bodies.getStore());

// Runs each module as the runner does, and says which one is running to what it makes. A module
// that began and did not end threw, or waits on one that did.
// The code each module last ran as, with its map back to its source inline: a place a run made is
// read through the code that made it. The server's transform of a file can be another code by the
// time a refusal is placed (round contracts2: after an edit of another module, a place of a
// module that did not run again was read three lines off, through its server's later code).
const ranCode = new Map<string, string>();

class Attributing extends ESModulesEvaluator {
  readonly unfinished = new Set<string>();

  override async runInlinedModule(
    context: ModuleRunnerContext,
    code: string,
    module?: Readonly<EvaluatedModuleNode>,
  ): Promise<void> {
    const file = module?.file;

    // What a module exports is in its context: the runner reads nothing of what this returns.
    if (file === undefined) {
      await super.runInlinedModule(context, code);

      return;
    }

    ran(file);
    ranCode.set(file, code);

    await bodies.run(file, async () => {
      this.unfinished.add(file);
      await super.runInlinedModule(context, code);
      this.unfinished.delete(file);
    });
  }
}

/** The server's environment that runs modules. */
export class Host extends Context.Service<
  Host,
  {
    readonly environment: RunnableDevEnvironment;
    /** Forgets every module that ran, so the next run of one runs all it imports again. */
    readonly forget: Effect.Effect<void>;
    /** The files a module, once run, was made from: itself and all it imports. */
    readonly files: (id: string) => ReadonlyArray<string>;
    /**
     * The modules that run again after a file changed, by file: the file's own, every module
     * that imports it through any number of others, and every module that began to run and did
     * not end. What these made is what the store forgets.
     */
    readonly rerun: (file: string) => ReadonlySet<string>;
  }
>()("@kutur-kit/strict-css/Host") {}

// The file that holds a style module as it was authored: itself, or what `strict-css build` kept
// beside a module it compiled.
const authored = (libraries: ReadonlyArray<Library>, id: string): string => {
  for (const library of libraries) {
    const source = library.sources.get(id);

    if (source !== undefined) return source;
  }

  return id;
};

// Every plugin of a config, out of its lists and promises.
const flat = async (option: PluginOption): Promise<ReadonlyArray<Plugin>> => {
  const settled = await option;

  if (Array.isArray(settled)) return (await Promise.all(settled.map(flat))).flat();

  return Predicate.isObject(settled) ? [settled] : [];
};

// The app's config file, loaded as the app's own command loads it. The runner's server is a
// dev server whatever the app runs, so a config left for it to load would be asked with
// `command: "serve"`: `defineConfig(({ command }) => …)` would give a style module the dev
// server's `define` in a build, and a plugin with `apply: "build"` would not run for one. The
// plugins the command keeps are given as plugins of the server's own command. A plugin is copied
// by its own properties: one whose hooks are methods of a class is not carried.
const loaded = async (config: ResolvedConfig): Promise<InlineConfig> => {
  // With no config file to load again, what a style module can read of the app's config.
  if (config.configFile === undefined) {
    return { define: config.define ?? {}, resolve: { alias: config.resolve.alias } };
  }

  const env = {
    command: config.command,
    mode: config.mode,
    isSsrBuild: false,
    isPreview: false,
  } as const;

  const file = await loadConfigFromFile(env, config.configFile, config.root, "error");

  if (file === null) return {};

  const { plugins, ...rest } = file.config;

  const kept = (await flat(plugins)).filter(({ apply }) =>
    Predicate.isFunction(apply)
      ? apply({ ...rest, mode: config.mode }, env)
      : apply === undefined || apply === config.command,
  );

  return {
    ...rest,
    // The server runs `serve`: said of each plugin kept, it keeps them all.
    plugins: kept.map((plugin): Plugin => ({ ...plugin, apply: "serve" })),
  };
};

const started = (
  config: ResolvedConfig,
  libraries: ReadonlyArray<Library>,
  guard: (file: string) => Refusal | undefined,
  evaluator: Attributing,
) =>
  Effect.acquireRelease(
    Effect.promise(async () =>
      createServer(
        mergeConfig(await loaded(config), {
          configFile: false,
          root: config.root,
          mode: config.mode,
          envDir: config.envDir,
          // A cache of its own. The app's plugins run here too, and one that names packages
          // to pre-bundle would have this server write them over the app's own pre-bundle,
          // under the pages that already hold modules of it.
          cacheDir: path.join(config.cacheDir, "strict-css"),
          logLevel: "error",
          clearScreen: false,
          appType: "custom",
          server: { middlewareMode: true, hmr: false, ws: false, watch: null },
          optimizeDeps: { noDiscovery: true, include: [] },
          // A library's modules are walked and run like the app's own.
          ssr: { noExternal: libraries.map((library) => library.name) },
          plugins: [
            {
              name: innerName,
              // A package an app's module names is loaded by Node as it was published, past
              // every hook but this one. One `strict-css build` compiled, in a package the build
              // was not told of, has no token and no helper to give: it is refused by name here,
              // before a style module fails on what the package no longer exports.
              async transform(code, id) {
                // Vite reads the patterns after this hook, those of a module a plugin makes
                // too. One character is added to a line, so the module's map stands but for
                // the columns after it on that line.
                const read = rooted(id.replace(/[?#].*$/, ""), code);
                const again = read === undefined ? undefined : { code: read, map: null };

                if (id.includes("\0") || id.includes("/node_modules/")) return again;

                if (exportsThen(id.replace(/[?#].*$/, ""), code)) {
                  throw new NotKept({
                    module: id.replace(/[?#].*$/, ""),
                    exported: "then",
                    issue:
                      "a module that exports then is a promise to whatever imports it whole, which calls it in place of taking the module",
                  });
                }

                const named = code.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"'./\0][^"']*)["']/g);

                for (const [, source = ""] of named) {
                  if (source.startsWith("node:")) continue;

                  const target = await this.resolve(source, id, { skipSelf: true });
                  const file = target?.id.replace(/[?#].*$/, "");
                  const refusal = file === undefined ? undefined : guard(file);

                  if (refusal !== undefined) throw refusal;
                }

                return again;
              },
              // A module `strict-css build` compiled is text: the one it was made from runs here,
              // under the compiled one's address, so every import of it finds the same module.
              load: async (id) => {
                const file = id.replace(/[?#].*$/, "");
                const source = authored(libraries, file);

                return source === file ? undefined : readFile(source, "utf8");
              },
            },
          ],
          // A stack is left as the running code's, in every host, and mapped once, below.
          environments: {
            ssr: {
              dev: {
                createEnvironment: (name, resolved) =>
                  createRunnableDevEnvironment(name, resolved, {
                    hot: false,
                    runnerOptions: { sourcemapInterceptor: false, hmr: false, evaluator },
                  }),
              },
            },
          },
        } satisfies InlineConfig),
      ),
    ),
    (server) => Effect.promise(() => server.close()),
  );

// What running a module threw, until its place is read.
class Raised extends Data.TaggedError("Raised")<{ readonly cause: unknown }> {}

const isPayload = (value: unknown): value is SourceMapPayload =>
  Predicate.hasProperty(value, "mappings") &&
  Predicate.isString(value.mappings) &&
  Predicate.hasProperty(value, "sources") &&
  Array.isArray(value.sources);

// Where something was thrown, in its source. The runner runs transformed code and gives each
// module the map back to its source, inline; the stack's place is read through it.
const sourced = async (
  environment: RunnableDevEnvironment,
  cause: unknown,
): Promise<Place | undefined> => {
  const running = placeOf(cause instanceof Error ? cause.stack : undefined);

  return running === undefined ? undefined : mapped(environment, running);
};

// The map of a module's code back to its source, read once a code: the build reads the place of
// every key and override made, many in one module.
const maps = new Map<string, { readonly code: string; readonly map: SourceMap | undefined }>();

const mapOf = (file: string, code: string): SourceMap | undefined => {
  const known = maps.get(file);

  if (known?.code === code) return known.map;

  const inline = /\/\/# sourceMappingURL=data:application\/json;base64,([\w+/=]+)\s*$/.exec(code);

  const payload: unknown =
    inline?.[1] === undefined
      ? undefined
      : JSON.parse(Buffer.from(inline[1], "base64").toString("utf8"));

  const map = isPayload(payload) ? new SourceMap(payload) : undefined;

  maps.set(file, { code, map });

  return map;
};

// A place of the running code, in its source.
const mapped = async (environment: RunnableDevEnvironment, running: Place): Promise<Place> => {
  try {
    const known = ranCode.get(running.file);
    const fetched = known === undefined ? await environment.fetchModule(running.file) : undefined;
    const code = known ?? (fetched !== undefined && "code" in fetched ? fetched.code : "");
    const map = mapOf(running.file, code);

    if (map === undefined) return running;

    const entry = map.findEntry(running.line - 1, running.column - 1);

    return "originalLine" in entry
      ? { file: running.file, line: entry.originalLine + 1, column: entry.originalColumn + 1 }
      : running;
  } catch {
    return running;
  }
};

/** The server and its evaluator, closed with the layer's scope. */
export const layer = (
  config: ResolvedConfig,
  libraries: ReadonlyArray<Library>,
  guard: (file: string) => Refusal | undefined = () => undefined,
): Layer.Layer<Evaluator | Host> => {
  const host = Layer.effect(
    Host,
    Effect.gen(function* () {
      const attributing = new Attributing();
      const server = yield* started(config, libraries, guard, attributing);
      const { ssr } = server.environments;

      const environment = yield* isRunnableDevEnvironment(ssr)
        ? Effect.succeed(ssr)
        : Effect.die("The ssr environment of a Vite server runs modules.");

      return {
        environment,
        forget: Effect.sync(() => {
          environment.moduleGraph.invalidateAll();
          environment.runner.clearCache();
          attributing.unfinished.clear();
        }),
        rerun: (file) => {
          const seen = new Set<string>(attributing.unfinished);
          const queue = [...(environment.moduleGraph.getModulesByFile(file) ?? [])];

          seen.add(file);

          for (const node of queue) {
            if (node.file !== null) seen.add(node.file);

            for (const importer of node.importers) {
              if (!queue.includes(importer)) queue.push(importer);
            }
          }

          return seen;
        },
        files: (id) => {
          const seen = new Set<string>();
          const queue = [environment.moduleGraph.getModuleById(id)];

          for (const node of queue) {
            if (node?.file === undefined || node.file === null || seen.has(node.file)) continue;

            // A dependency does not change under a running server.
            if (!node.file.includes("/node_modules/")) seen.add(node.file);

            queue.push(...node.importedModules);
          }

          return [...seen];
        },
      };
    }),
  );

  const evaluator = Layer.effect(
    Evaluator,
    Effect.gen(function* () {
      const { environment } = yield* Host;

      return {
        run: (id: string) =>
          Effect.tryPromise({
            try: async () => {
              // A module that exports `then` does not get here: the server refuses it where
              // it transforms it.
              const exported: unknown = await environment.runner.import(id);

              return isHolder(exported) ? exportsOf(id, exported) : {};
            },
            catch: (cause) => new Raised({ cause }),
          }).pipe(
            Effect.catch(({ cause }) =>
              Effect.flatMap(
                Effect.promise(() => sourced(environment, cause)),
                (place) => Effect.fail(thrown(id, cause, place)),
              ),
            ),
          ),
        source: (id: string) =>
          Effect.promise(() =>
            readFile(authored(libraries, id), "utf8").then(
              (text) => text,
              () => undefined,
            ),
          ),
        placed: (place: Place) => Effect.promise(() => mapped(environment, place)),
        imported: () => [],
      };
    }),
  );

  return Layer.provideMerge(evaluator, host);
};
