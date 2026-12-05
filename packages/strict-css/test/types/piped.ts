// The piped forms of `Look.merge`, `Look.replace` and `Part.override`: each has the type of its
// data-first form, exactly, alone and written as an argument of another constructor. What each
// refuses is in test/messages/errs.ts, with its sentence.
import { pipe } from "effect";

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
