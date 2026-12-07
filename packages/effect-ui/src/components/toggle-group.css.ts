// A style module: the well of a ToggleGroup and the segments inside it, a recipe each.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import {
  control,
  focus,
  ringed,
  segmentCaps,
  segments,
  sizes,
  themes,
  tones,
} from "../design/looks.css.ts";

const parts = {
  // The well's shadow is its edge.
  root: Part.make(Part.noFacts, { deny: ["boxShadow"], tokens: themes }),
};

/**
 * A well as tall as a control, with the items inside it in a row, or a column when the group is
 * vertical.
 */
export const root = Recipe.make(parts.root, {
  base: segments.well,
  variants: {
    orientation: Recipe.like(Recipe.literals(["horizontal", "vertical"]), {
      horizontal: Look.empty,
      vertical: segments.vertical,
    }),
    /** Left out, the size around the group, and `md` on a page. */
    size: Recipe.optional(sizes),
  },
});

/**
 * A segment of the well: its label quiet while it is not pressed, and raised out of the well
 * while it is, as an outlined control stands on the page. Its focus ring is drawn inside it,
 * where the next segment would cover one outside.
 */
export const item = Recipe.make(ringed, {
  base: Look.replace(Look.merge(focus.ring, control.base), Look.merge(segments.item, focus.inset)),
  variants: {
    /** `neutral` (default), or the tone a pressed item's label takes. */
    tone: Recipe.withDefault(tones, "neutral"),
    /** Which ends hold an icon. Name an icon alone with `aria-label`. */
    icon: Recipe.optional(segmentCaps),
    // A flag has a look for `true` alone, and a segment has one for each: two cases.
    pressed: Recipe.withDefault(
      {
        off: segments.off,
        // The outline fill's ring is outside; a segment's stays inside.
        on: Look.replace(segments.on, Look.make({ outlineOffset: "-2px" })),
      },
      "off",
    ),
    disabled: Recipe.flag(control.disabled),
  },
});
