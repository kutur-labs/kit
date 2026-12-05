// Which style modules an app has: those its entries reach. A build must know before it writes
// anything, because short names are assigned over every class and both environments embed one
// stylesheet's address. The walk transforms each reachable module in the runner's server, which
// applies the app's plugins, and reads the imports Vite recorded.

import type { Refusal } from "./errors.ts";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import * as Effect from "effect/Effect";

import { isRefusal } from "./compiler.ts";
import { Host } from "./evaluator-vite.ts";

// A tag's attributes, quoted or not: `type=module`, `src="/main.ts"`.
const attributesOf = (tag: string): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Array.from(
      tag.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g),
      ([, name = "", double, single, bare]) => [name.toLowerCase(), double ?? single ?? bare ?? ""],
    ),
  );

const resolved = (root: string, html: string, source: string): string =>
  source.startsWith("/") ? path.join(root, source) : path.resolve(path.dirname(html), source);

// The module scripts of a page, as files: each script's `src`, and what an inline module script
// imports.
const scripts = (root: string, html: string): ReadonlyArray<string> =>
  Array.from(
    readFileSync(html, "utf8")
      .replaceAll(/<!--[\s\S]*?-->/g, "")
      .matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi),
    ([, tag = "", body = ""]) => {
      const attributes = attributesOf(tag);

      if (attributes["type"]?.toLowerCase() !== "module") return [];

      const sources =
        attributes["src"] === undefined
          ? Array.from(
              body.matchAll(/\b(?:import|from)\s*\(?\s*["']([^"']+)["']/g),
              ([, source = ""]) => source,
            )
          : [attributes["src"]];

      return sources
        .filter((source) => source !== "" && !/^(?:[a-z]+:)?\/\//.test(source))
        .map((source) => resolved(root, html, source));
    },
  ).flat();

/** What a walk found. */
export interface Walked {
  /** The style modules reached, in the order a page would run them. */
  readonly reached: ReadonlyArray<string>;
  /** The modules the server could not transform, each with what it said: nothing was read of them. */
  readonly unread: ReadonlyArray<readonly [module: string, why: string]>;
}

/**
 * The style modules reached from some entries, in the order a page would run them: each module's
 * imports in the order it writes them, and what a module imports before the module after it. A
 * style module is not walked into: what it imports runs at build time and is in no bundle.
 */
export const walk = (
  root: string,
  entries: ReadonlyArray<string>,
  isStyle: (file: string) => boolean,
): Effect.Effect<Walked, Refusal, Host> =>
  Effect.gen(function* () {
    const { environment } = yield* Host;
    const found = new Set<string>();
    const seen = new Set<string>();
    const unread: Array<readonly [module: string, why: string]> = [];

    // By file for an entry, by Vite's own address for what a module imports: a module another
    // plugin writes has an address and no file.
    const visit = (url: string, file: string | undefined): Effect.Effect<void, Refusal> =>
      Effect.gen(function* () {
        if (seen.has(url)) return;

        seen.add(url);

        if (file !== undefined && isStyle(file)) {
          found.add(file);

          return;
        }

        // A module the runner's server cannot transform holds no import this walk can read. A
        // style module behind it is refused when the bundler meets it (`NotScanned`). What the
        // server refused of this package's own accord is the build's refusal.
        const read = yield* Effect.promise(async () => {
          try {
            await environment.transformRequest(url);

            return { node: await environment.moduleGraph.getModuleByUrl(url) };
          } catch (cause) {
            if (!isRefusal(cause)) {
              unread.push([file ?? url, cause instanceof Error ? cause.message : String(cause)]);
            }

            return { refusal: isRefusal(cause) ? cause : undefined };
          }
        });

        const node = yield* read.refusal === undefined
          ? Effect.succeed(read.node)
          : Effect.fail(read.refusal);

        for (const imported of node?.importedModules ?? []) {
          yield* visit(imported.url, imported.file?.replace(/[?#].*$/, "") ?? undefined);
        }
      });

    for (const entry of entries) {
      for (const file of entry.endsWith(".html") ? scripts(root, entry) : [entry]) {
        yield* visit(file, existsSync(file) ? file : undefined);
      }
    }

    return { reached: [...found], unread };
  });
