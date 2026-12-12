// The type of a drawn element: what it still takes, and the state attributes of its part that
// it refuses. Each `@ts-expect-error` is a refusal the package claims; test/messages holds the
// sentence of each.
import type * as Html from "effect/ui/html/Html";

import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

declare const same: <A, B>(equal: Same<A, B>) => void;

declare const h: Html.H<never>;

const facts = Part.facts({
  states: { selected: true, side: ["top", "bottom"], "anchor-hidden": true },
});

const stated = Recipe.make(Part.make("stated", facts, {}), { base: Look.empty });

const free = Recipe.make(Part.make("free", Part.noFacts, {}), { base: Look.empty });

const tab = Style.on(h, "div", stated);

const plain = Style.on(h, "div", free);

// The states are in the drawn element's type, by name.
type Bare = ReturnType<typeof h.div.attr>;

same<typeof tab, Style.Sealed<Bare, "selected" | "side" | "anchor-hidden">>(true);

same<typeof plain, Style.Sealed<Bare>>(true);

same<
  Style.Sealed<Bare> extends Style.SealedElement<
    never,
    Style.Drawn,
    infer _E,
    HTMLDivElement,
    "div"
  >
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
const viaPart = Style.on(h, "div", stated, {
  part: (element) => element.attr("data-selected", ""),
});

// @ts-expect-error -- a state of the part, after the part ran
viaPart.attr("data-selected", undefined);

// A part is typed by the element `h` makes for the tag.
Style.on(h, "div", stated, { part: (element) => element.attr("id", "a") });

// Round 2: a writer generic in its key takes a record of the element's fields. The seal's hooks
// are in the element's type, so a record with none, or with a list of its own, is refused.
declare const copyInto: <T, K extends keyof T>(to: T, from: Pick<T, K>) => T;

// @ts-expect-error -- no hooks
copyInto(tab, { hooks: undefined });

const identity = <N>(node: N): N => node;

// @ts-expect-error -- a list of hooks a program made
copyInto(viaPart, { hooks: [identity] });

// @ts-expect-error -- after a method that returns the builder
copyInto(tab.attr("id", "a"), { hooks: [] });

// The seal's hooks are a read-only list: a write to it through its own type is refused. Through
// a type that reads it as writable it is a write in place, which is out of scope.
// @ts-expect-error -- the seal's hook replaced by index
tab.hooks[0] = identity;

// @ts-expect-error -- the list emptied by its length
tab.hooks.length = 0;

// A record of fields the seal does not hold is taken: what is built from it is held when it is
// built.
copyInto(tab, { elementKey: "k" });
