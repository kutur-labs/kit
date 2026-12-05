// The type of a drawn element: what it still takes, and the state attributes of its part that
// it refuses. Each `@ts-expect-error` is a refusal the package claims; test/messages holds the
// sentence of each.
import type * as Html from "effect/ui/html/Html";

import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Style from "../../src/Style.ts";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

declare const same: <A, B>(equal: Same<A, B>) => void;

declare const h: Html.H<never>;

const facts = Part.facts({
  states: { selected: true, side: ["top", "bottom"], "anchor-hidden": true },
});

const stated = Recipe.make(Part.make(facts, {}), { base: Look.empty });

const free = Recipe.make(Part.make(Part.noFacts, {}), { base: Look.empty });

const tab = h.div.pipe(Style.on(stated));

const plain = h.div.pipe(Style.on(free));

// The states are in the drawn element's type, by name.
type Bare = ReturnType<typeof h.div.attr>;

same<typeof tab, Style.Sealed<Bare, "selected" | "side" | "anchor-hidden">>(true);

same<typeof plain, Style.Sealed<Bare>>(true);

same<
  Style.Sealed<Bare> extends Style.SealedElement<never, never, infer _E, HTMLDivElement, "div">
    ? true
    : false,
  true
>(true);

// Other attributes are the caller's, also other data-* ones.
tab.attr("id", "a").attr("data-testid", "b").attrs({ "aria-label": "c", "data-index": "1" });

// A recipe with no state refuses none.
plain.attr("data-selected", "");

// @ts-expect-error -- a state of the part
tab.attr("data-selected", "");

// @ts-expect-error -- a state with values, by its name
tab.attr("data-side", "top");

// @ts-expect-error -- effect/ui folds ASCII case in an attribute's name
tab.attr("DATA-ANCHOR-HIDDEN", "");

// @ts-expect-error -- in a record of attributes too
tab.attrs({ id: "a", "data-selected": "" });

// The refusal survives the methods that return the builder.
// @ts-expect-error -- after children
tab.children("text").attr("data-selected", "");

// A part given with `part` keeps the states of the recipe.
const viaPart = Style.on(h.div, stated, { part: (element) => element.attr("data-selected", "") });

// @ts-expect-error -- a state of the part, after the part ran
viaPart.attr("data-selected", undefined);

// A part is typed by the element it is given, which a pipe gives later: it goes with the
// element.
Style.on(h.div, stated, { part: (element) => element.attr("id", "a") });

// @ts-expect-error -- a part in a pipe
h.div.pipe(Style.on(stated, { part: (element: typeof h.div) => element }));
