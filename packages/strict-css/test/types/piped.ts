// The piped forms of `Look.merge`, `Look.replace` and `Part.override`: each has the type of its
// data-first form, exactly, alone and written as an argument of another constructor. What each
// refuses is in test/messages/errs.ts, with its sentence.
import { flow, pipe } from "effect";

import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const ink = Look.make({ color: "#000" });

const paper = Look.make({ color: "#fff" });

const grid = Look.make({ display: "grid" });

const facts = Part.facts({ states: { open: true } });

const ringed = Part.make(facts, { deny: ["boxShadow"] });

// --- Look.merge -------------------------------------------------------------------------------

export const merged = Look.merge(ink, grid);

export const mergedPiped = pipe(ink, Look.merge(grid));

holds<Equal<typeof merged, typeof mergedPiped>>();

holds<
  Equal<Look.FieldsOf<typeof mergedPiped>, { readonly color: "#000"; readonly display: "grid" }>
>();

// --- Look.replace -----------------------------------------------------------------------------

export const replaced = Look.replace(ink, paper);

export const replacedPiped = pipe(ink, Look.replace(paper));

holds<Equal<typeof replaced, typeof replacedPiped>>();

holds<Equal<Look.FieldsOf<typeof replacedPiped>, { readonly color: "#fff" }>>();

// --- Written as an argument: neither form loses the fields of its looks -------------------------

export const nested = Recipe.make(ringed, { base: Look.merge(Look.replace(ink, paper), grid) });

export const nestedPiped = Recipe.make(ringed, {
  base: pipe(ink, Look.replace(paper), Look.merge(grid)),
});

holds<Equal<typeof nested, typeof nestedPiped>>();

export const all = Look.mergeAll(
  Look.replace(ink, paper),
  pipe(grid, Look.merge(Look.make({ opacity: 1 }))),
);

holds<
  Equal<
    Look.FieldsOf<typeof all>,
    { readonly color: "#fff"; readonly display: "grid"; readonly opacity: 1 }
  >
>();

// --- Part.override: the contract first in both forms --------------------------------------------

export const corner = Part.override(ringed, grid);

export const cornerPiped = pipe(grid, Part.override(ringed));

holds<Equal<typeof corner, typeof cornerPiped>>();

holds<Equal<typeof cornerPiped, Part.Override<"display", never>>>();

// A fact of the part, read by the look, is in the override's type in both forms.
const shown = Look.make({ opacity: { rest: 0, [facts.states.open]: 1 } });

export const shownDirect = Part.override(ringed, shown);

export const shownPiped = pipe(shown, Part.override(ringed));

holds<Equal<typeof shownDirect, Part.Override<"opacity", "open">>>();

holds<Equal<typeof shownPiped, Part.Override<"opacity", "open">>>();

// --- Under `flow`: the function is made before its look is known --------------------------------

// Each alone is the function its piped form is, and gives the type of the data-first form.
export const mergedFlowed = flow(Look.merge(grid))(ink);

export const replacedFlowed = flow(Look.replace(paper))(ink);

export const cornerFlowed = flow(Part.override(ringed))(grid);

holds<Equal<typeof mergedFlowed, typeof merged>>();

holds<Equal<typeof replacedFlowed, typeof replaced>>();

holds<Equal<typeof cornerFlowed, typeof corner>>();

// After a function whose result is known, a piped combinator is held to that result.
const inked = (looks: ReadonlyArray<typeof ink>) => looks[0] ?? ink;

export const afterKnown = flow(inked, Look.merge(grid), Part.override(ringed));

holds<Equal<ReturnType<typeof afterKnown>, Part.Override<"color" | "display", never>>>();

// Two piped combinators in one `flow` are not composed: the second is held to the look the
// first gives, which is not known before the function is called, and a check has no answer for
// a look it cannot read. `pipe(look, …)` is the form for a chain.
// @ts-expect-error -- the look the first combinator gives is not known where the second is held to it
export const chained = flow(Look.merge(grid), Part.override(ringed));
