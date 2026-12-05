// A compiled module's text, run: what a bundle that imports the module has of it.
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

/** The exports of a compiled module's text. `A` is what the test knows the module exports. */
export const evaluated = <A = Readonly<Record<string, Literal>>>(code: string): Effect.Effect<A> =>
  Effect.promise(
    async () =>
      // SAFETY: the text is a module of literals the compiler wrote from the exports the test
      // names, so its namespace has those names.
      (await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(code)}`)) as A,
  );
