// How the CLI runs a style module: Node's own `import()`, of JavaScript or of TypeScript that
// Node runs as it is.

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";

import { Evaluator, thrown } from "./compiler.ts";
import { sourceOf } from "./manifest.ts";
import { exportsOf, isHolder, reader } from "./serialize.ts";

const ran = new Set<string>();

// A style module `strict-css build` compiled holds literals: no contract, no token and no look
// that reads a fact. A style module that imports one gets the module as it was authored, which
// the command kept beside it, so an app's override is made for a library's contract and a
// library's token is there to read. Every import of the compiled module is answered with the
// same file, so it runs once.
const authored = (url: string): string | undefined => {
  const source = url.startsWith("file:") ? sourceOf(fileURLToPath(url)) : "";

  return source !== "" && source !== fileURLToPath(url) && existsSync(source)
    ? pathToFileURL(source).href
    : undefined;
};

// Each compiled library module an import was answered for with the module as authored, in the
// order first asked: a sentence names it by the compiled module, as a build does.
const answered = new Set<string>();

let hooked = false;

const hook = (): void => {
  if (hooked) return;

  hooked = true;

  registerHooks({
    resolve: (specifier, context, next) => {
      const resolved = next(specifier, context);
      const source = authored(resolved.url);

      if (source !== undefined) answered.add(fileURLToPath(resolved.url));

      return source === undefined ? resolved : { ...resolved, url: source };
    },
  });
};

/**
 * Runs each module once in this process: Node keeps a module it has run, and a module that does
 * not run again makes nothing in a second pass's store. Asking twice is a defect.
 */
export const layer: Layer.Layer<Evaluator> = Layer.succeed(Evaluator, {
  run: (id) =>
    ran.has(id)
      ? Effect.die(new Error(`${id} ran already in this process. Node runs a module once.`))
      : Effect.tryPromise({
          try: async () => {
            ran.add(id);
            hook();

            // Through a module that holds the namespace: `import()` of the style module itself
            // would call its export `then`.
            const read: unknown = await import(
              `data:text/javascript,${encodeURIComponent(reader(pathToFileURL(id).href))}`
            );

            const held: unknown = Predicate.hasProperty(read, "held") ? read.held : undefined;
            const exported: unknown = Array.isArray(held) ? held[0] : undefined;

            return isHolder(exported) ? exportsOf(id, exported) : {};
          },
          catch: (cause) => thrown(id, cause, undefined, true),
        }),
  source: (id) =>
    Effect.promise(() =>
      readFile(id, "utf8").then(
        (text) => text,
        () => undefined,
      ),
    ),
  // Node strips the types of a module in place: its places are the source's.
  placed: Effect.succeed,
  // A module this layer ran is the app's own, compiled by its own ask.
  imported: () => [...answered].filter((file) => !ran.has(file)),
});
