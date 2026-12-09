// A compiled module's text, run: what a bundle that imports the module has of it.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { Effect } from "effect";

/** What a compiled module holds: literals, and nothing a style module made them with. */
export type Literal =
  | string
  | number
  | boolean
  | null
  | undefined
  | RegExp
  | ReadonlyArray<Literal>
  | { readonly [name: string]: Literal };

// A compiled module imports `Drawing.compiled`, which marks each look and recipe as one
// `Drawing.make` draws. It is run as a file of this package through Vitest, so that the module
// it imports is the one the tests draw with: a module loaded apart would mark them in a copy of
// its own.
const directory = fileURLToPath(new URL(`../.cases/evaluated-${process.pid}/`, import.meta.url));

const drawing = fileURLToPath(new URL("../../src/Drawing.ts", import.meta.url));

let count = 0;

/** The exports of a compiled module's text. `A` is what the test knows the module exports. */
export const evaluated = <A = Readonly<Record<string, Literal>>>(code: string): Effect.Effect<A> =>
  Effect.promise(async () => {
    const file = `${directory}${count++}.js`;

    mkdirSync(directory, { recursive: true });
    writeFileSync(
      file,
      code.replaceAll('"@kutur-kit/strict-css/Drawing"', JSON.stringify(drawing)),
    );

    // SAFETY: the text is a module of literals the compiler wrote from the exports the test
    // names, so its namespace has those names.
    return (await import(/* @vite-ignore */ file)) as A;
  });
