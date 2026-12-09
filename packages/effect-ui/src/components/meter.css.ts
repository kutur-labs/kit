// A style module: everything Meter's elements can be drawn with, a recipe each: a label and the
// value on one line, over a thin round track the indicator fills in a tone. Progress draws its
// root, its label, its value and its track with these.
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import { bar, free, sizes, themes, tones } from "../design/looks.css.ts";

const parts = {
  // The track clips the indicator to its round ends.
  track: Part.make(Part.noFacts, { deny: ["overflowInline", "overflowBlock"], tokens: themes }),
  indicator: Part.make(Facts.meterIndicator, { deny: ["insetInlineEnd"], tokens: themes }),
};

/**
 * The label at the start and the value at the end, over the track. Either may be left out: the
 * value keeps the end and the track a row of its own.
 */
export const root = Recipe.make(free, {
  base: bar.root,
  variants: {
    /** `accent` when left out; `danger` for a value that warns. */
    tone: Recipe.withDefault(tones, "accent"),
    /** Left out, the size around the bar, and `md` on a page. It sets the text's size. */
    size: Recipe.optional(sizes),
  },
});

/** What names the bar, at the weight of a field's label. */
export const label = Recipe.make(free, { base: bar.label });

/**
 * The value's text, quiet by its weight and color. Its digits keep one width, so the text does
 * not shake as the value moves.
 */
export const value = Recipe.make(free, { base: bar.value });

/**
 * A well as wide as the root, which sets the bar's thickness: effect/ui/kit gives the indicator
 * `height: inherit`.
 */
export const track = Recipe.make(parts.track, { base: bar.track });

/**
 * The fill, in the tone. It eases to the width effect/ui/kit writes, and snaps under reduced
 * motion. Forced colors keep the fill: the tone is a system color there.
 */
export const indicator = Recipe.make(parts.indicator, { base: bar.indicator });
