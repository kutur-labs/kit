// A style module: what the attacks in attacks.ts are drawn with. A card whose part has one
// state and writes one inset inline, and the two elements of a scrollbar of effect/ui/kit.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

const facts = Part.facts({ states: { selected: true }, writes: ["insetInlineStart"] });

const percent = Token.dynamic("sealPercent", { unit: "%", initial: 0 });

const base = Look.make({
  display: "block",
  boxShadow: {
    rest: Css.shadow({ spread: "1px", color: "#ff0000" }),
    [facts.states.selected]: Css.shadow({ spread: "4px", color: "#00ff00" }),
  },
});

/** A part's element: a look that reads the part's state. */
export const card = Recipe.make(Part.make(facts, { deny: ["boxShadow"] }), { base });

/** The same with a dynamic property, which is written to the inline style. */
export const sized = Recipe.make(Part.make(facts, { deny: ["boxShadow"] }), {
  base: Look.merge(base, Look.make({ inlineSize: percent })),
  dynamic: { percent },
});

/** An element no part owns. */
export const plain = Look.make({ display: "block" });

const thumbFacts = Part.facts({
  states: { selected: true },
  sometimes: ["height", "width", "visibility"],
});

/** A scrollbar's thumb: effect/ui/kit writes its length, and hides it until it is measured. */
export const thumb = Recipe.make(Part.make(thumbFacts, {}), { base });

const trackFacts = Part.facts({
  writes: ["position", "touchAction", "userSelect"],
  sometimes: ["top", "bottom", "inset-inline-start", "inset-inline-end"],
});

/** The scrollbar: effect/ui/kit places it along an edge of the root. */
export const track = Recipe.make(Part.make(trackFacts, {}), {
  base: Look.make({ display: "flex" }),
});
