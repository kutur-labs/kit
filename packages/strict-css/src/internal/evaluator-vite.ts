// How the plugin runs a style module: in the module runner of a Vite server of its own, made
// from the app's config file, root and mode, so aliases, `define`, `.env` files and the app's
// other plugins are the build's. The server listens on nothing and watches nothing.
//
// The app's config is loaded a second time for it. This plugin finds itself in that server by the
// plugin named below, and does nothing there: style modules run as the modules they are.

import type { Refusal } from "./errors.ts";
import type { InlineConfig, ResolvedConfig, RunnableDevEnvironment } from "vite";

import { readFile } from "node:fs/promises";
import { SourceMap, type SourceMapPayload } from "node:module";

import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import { createRunnableDevEnvironment, createServer, isRunnableDevEnvironment } from "vite";

import { Evaluator, placeOf, thrown, type Library, type Place } from "./compiler.ts";
import { isHolder } from "./serialize.ts";

/** The plugin that marks the server style modules run in. */
export const innerName = "strict-css:runner";

/** The server's environment that runs modules. */
export class Host extends Context.Service<
  Host,
  {
    readonly environment: RunnableDevEnvironment;
    /** Forgets every module that ran, so the next run of one runs all it imports again. */
    readonly forget: Effect.Effect<void>;
    /** The files a module, once run, was made from: itself and all it imports. */
    readonly files: (id: string) => ReadonlyArray<string>;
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

const started = (
  config: ResolvedConfig,
  libraries: ReadonlyArray<Library>,
  guard: (file: string) => Refusal | undefined,
) => {
  const carried: InlineConfig = {};

  // With no config file to load again, what a style module can read of the app's config.
  if (config.configFile === undefined) {
    carried.define = config.define ?? {};
    carried.resolve = { alias: config.resolve.alias };
  }

  return Effect.acquireRelease(
    Effect.promise(() =>
      createServer({
        ...carried,
        configFile: config.configFile ?? false,
        root: config.root,
        mode: config.mode,
        envDir: config.envDir,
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
              if (id.includes("/node_modules/") || id.includes("\0")) return undefined;

              const named = code.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"'./\0][^"']*)["']/g);

              for (const [, source = ""] of named) {
                if (source.startsWith("node:")) continue;

                const target = await this.resolve(source, id, { skipSelf: true });
                const file = target?.id.replace(/[?#].*$/, "");
                const refusal = file === undefined ? undefined : guard(file);

                if (refusal !== undefined) throw refusal;
              }

              return undefined;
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
                  runnerOptions: { sourcemapInterceptor: false, hmr: false },
                }),
            },
          },
        },
      }),
    ),
    (server) => Effect.promise(() => server.close()),
  );
};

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

  if (running === undefined) return undefined;

  try {
    const fetched = await environment.fetchModule(running.file);
    const code = "code" in fetched ? fetched.code : "";
    const inline = /\/\/# sourceMappingURL=data:application\/json;base64,([\w+/=]+)\s*$/.exec(code);

    if (inline?.[1] === undefined) return running;

    const payload: unknown = JSON.parse(Buffer.from(inline[1], "base64").toString("utf8"));

    if (!isPayload(payload)) return running;

    const map = new SourceMap(payload);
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
      const server = yield* started(config, libraries, guard);
      const { ssr } = server.environments;

      const environment = yield* isRunnableDevEnvironment(ssr)
        ? Effect.succeed(ssr)
        : Effect.die("The ssr environment of a Vite server runs modules.");

      return {
        environment,
        forget: Effect.sync(() => {
          environment.moduleGraph.invalidateAll();
          environment.runner.clearCache();
        }),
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
              const exported: unknown = await environment.runner.import(id);

              return isHolder(exported) ? { ...exported } : {};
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
      };
    }),
  );

  return Layer.provideMerge(evaluator, host);
};
