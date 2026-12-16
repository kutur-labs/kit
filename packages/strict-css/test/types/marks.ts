import * as Cond from "../../src/Cond.ts";
import * as Look from "../../src/Look.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Facts from "../app/facts.ts";
import { free, positioned } from "../app/looks.css.ts";

const m = Cond.mark("row");

// @ts-expect-error -- a state read of an element whose facts the mark does not give
Cond.within(m, "[data-nonsense]");

const placed = Cond.mark("placed", Facts.positioner);

const hiddenAnchor = Cond.within(placed, Facts.positioner.states["anchor-hidden"]);

// @ts-expect-error -- a state the marked element's part does not have
Cond.within(placed, "[data-open]");

// A pseudo-class of the marked element reads no fact.
export const hovered = Cond.within(m, Cond.hover);

// The reader reads no fact of its own element.
export const reader = Recipe.make(free, {
  base: Look.make({ color: { rest: "#000", [hiddenAnchor]: "#111" } }),
});

// The element marked has the facts.
export const marked = Recipe.make(positioned, { base: Look.make({ mark: placed }) });

Recipe.make(free, {
  // @ts-expect-error -- a mark that promises facts, on an element whose part lacks them
  base: Look.make({ mark: placed }),
});
