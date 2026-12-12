// The compiler's host in a test: a table of modules, each a function that runs when the module
// is asked for. No file is read and no Vite server starts.
import { Effect, Layer } from "effect";

import { Evaluator, thrown } from "../../src/internal/compiler.ts";
import { runningBy } from "../../src/internal/makers.ts";
import { isHolder } from "../../src/internal/serialize.ts";

// The module whose function runs, as the plugin's runner says of a module's body: a surface is
// named by the module that made it, and not by this test's file it is written in.
let running: string | undefined;

runningBy(() => running);

export const table = (
  modules: Readonly<Record<string, () => object>>,
  sources: Readonly<Record<string, string>> = {},
): Layer.Layer<Evaluator> =>
  Layer.succeed(Evaluator, {
    run: (id) =>
      Effect.try({
        try: () => {
          const run = Object.hasOwn(modules, id) ? modules[id] : undefined;

          if (run === undefined) throw new Error(`No module ${id}.`);

          running = id;

          let exported: object;

          try {
            exported = run();
          } finally {
            running = undefined;
          }

          return isHolder(exported) ? exported : {};
        },
        catch: (cause) => thrown(id, cause),
      }),
    source: (id) => Effect.succeed(Object.hasOwn(sources, id) ? sources[id] : undefined),
    placed: Effect.succeed,
    imported: () => [],
  });
