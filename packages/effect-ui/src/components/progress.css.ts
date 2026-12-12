// A style module: everything Progress's elements can be drawn with. Its root, its label, its
// value and its track are a Meter's; its indicator sweeps while the value is unknown.
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import { bar, themes } from "../design/looks.css.ts";

export { label, root, track, value } from "./meter.css.ts";

export const parts = {
  // effect/ui/kit writes the indicator's start, its height and its width inline while the value
  // is known, and nothing while it is not: no fact, and a caller sets none of them.
  indicator: Part.make("@kutur-kit/effect-ui/Progress.indicator", Facts.progressIndicator, {
    deny: ["insetInlineStart", "insetInlineEnd", "blockSize", "inlineSize"],
    tokens: themes,
  }),
};

/**
 * The fill, in the tone. While the value is unknown a segment 40% of the track wide sweeps from
 * wholly before the track's start to wholly past its end; under reduced motion it fills the
 * track and breathes, as a segment standing still would read as a value.
 */
export const indicator = Recipe.make(parts.indicator, {
  base: bar.indicator,
  variants: { sweeping: Recipe.flag(bar.sweeping) },
});
