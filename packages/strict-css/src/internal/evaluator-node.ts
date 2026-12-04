// How the CLI runs a style module: Node's own `import()`, of JavaScript or of TypeScript that
// Node runs as it is.

import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { Evaluator, thrown } from "./compiler.ts";
import { isHolder } from "./serialize.ts";

const ran = new Set<string>();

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

            const exported: unknown = await import(pathToFileURL(id).href);

            return isHolder(exported) ? { ...exported } : {};
          },
          catch: (cause) => thrown(id, cause),
        }),
  source: (id) =>
    Effect.promise(() =>
      readFile(id, "utf8").then(
        (text) => text,
        () => undefined,
      ),
    ),
});
