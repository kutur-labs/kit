// A style module: what the attacks in attacks.ts are drawn with. A card whose part has one
// state and writes one inset inline, and the two elements of a scrollbar of effect/ui/kit.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

const facts = Part.facts({ states: { selected: true }, writes: ["insetInlineStart"] });

const percent = Token.dynamic("sealPercent", { unit: "%", initial: 0 });

// It draws no text a reader reads: the engine colors a button's, which no check reads here.
const base = Look.merge(
  Surface.decor({ fill: "transparent" }),
  Look.make({
    display: "block",
    boxShadow: {
      rest: Css.shadow({ spread: "1px", color: "#ff0000" }),
      [facts.states.selected]: Css.shadow({ spread: "4px", color: "#00ff00" }),
    },
  }),
);

const root = Part.make("root", facts, { deny: ["boxShadow"] });

/** A part's element: a look that reads the part's state. */
export const card = Recipe.make(root, { base });

/** The page's ground, which the card lies on. */
export const ground = Surface.ground("sealGround", { fill: "#ffffff", ink: "#171717" });

/**
 * An override the card's contract takes. It sets no color: the build reads it over the card's
 * rows, and the card is a decor, which holds no text.
 */
export const blue = Part.override(root, Look.make({ zIndex: 1 }));

/** Another that sets the same key. */
export const ink = Part.override(root, Look.make({ zIndex: 2 }));

/** The same with a dynamic property, which is written to the inline style. */
export const sized = Recipe.make(Part.make("sized", facts, { deny: ["boxShadow"] }), {
  base: Look.merge(base, Look.make({ inlineSize: percent })),
  dynamic: { percent },
});

/** An element no part owns. */
export const plain = Look.merge(
  // It draws no text a reader reads: the engine colors a button's, which no check reads here.
  Surface.decor({ fill: "transparent" }),
  Look.make({ display: "block" }),
);

const thumbFacts = Part.facts({
  states: { selected: true },
  sometimes: ["height", "width", "visibility"],
});

/** A scrollbar's thumb: effect/ui/kit writes its length, and hides it until it is measured. */
export const thumb = Recipe.make(Part.make("thumb", thumbFacts, {}), { base });

const trackFacts = Part.facts({
  writes: ["position", "touchAction", "userSelect"],
  sometimes: ["top", "bottom", "inset-inline-start", "inset-inline-end"],
});

/** The scrollbar: effect/ui/kit places it along an edge of the root. */
export const track = Recipe.make(Part.make("track", trackFacts, {}), {
  base: Look.make({ display: "flex" }),
});

const scrollbarFacts = Part.facts({
  states: { selected: true },
  writes: ["position", "touchAction", "userSelect"],
  sometimes: ["top", "bottom", "inset-inline-start", "inset-inline-end"],
});

/** A scrollbar whose look reads a state effect/ui/kit does not write. */
export const selectable = Recipe.make(Part.make("selectable", scrollbarFacts, {}), { base });

const pressFacts = Part.facts({ states: { pressed: true } });

/** A toggle's element: its look reads the state the toggle writes. */
export const press = Recipe.make(Part.make("press", pressFacts, {}), {
  base: Look.merge(
    Surface.decor({ fill: "transparent" }),
    Look.make({
      display: "block", // It draws no text a reader reads: the engine colors a button's, which no check reads here.
      boxShadow: {
        rest: Css.shadow({ spread: "1px", color: "#ff0000" }),
        [pressFacts.states.pressed]: Css.shadow({ spread: "4px", color: "#00ff00" }),
      },
    }),
  ),
});

/** A look that reads an attribute no part owns. */
export const chosen = Look.make({
  display: "block",
  boxShadow: {
    rest: Css.shadow({ spread: "1px", color: "#ff0000" }),
    [Cond.aria("selected", "true")]: Css.shadow({ spread: "4px", color: "#00ff00" }),
  },
});
