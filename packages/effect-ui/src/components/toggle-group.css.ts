// A style module: the well of a ToggleGroup and the segments inside it, a recipe each.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import {
  control,
  disabled,
  focus,
  layered,
  segmentCaps,
  segments,
  sizes,
  themes,
  tones,
} from "../design/looks.css.ts";

export const parts = {
  // The well's shadow is its edge.
  root: Part.make("@kutur-kit/ui/ToggleGroup.root", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: themes,
  }),
  item: Part.make("@kutur-kit/ui/ToggleGroup.item", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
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
export const item = Recipe.make(parts.item, {
  base: Look.merge(
    Look.replace(
      Look.merge(focus.ring, control.base),
      Look.merge(segments.item, focus.inset, Look.make({ flexShrink: 1, textWrapMode: "wrap" })),
    ),
    Look.make({ overflowWrap: "anywhere" }),
  ),
  variants: {
    /** `neutral` (default), or the tone a pressed item's label takes. */
    tone: Recipe.withDefault(tones, "neutral"),
    /** Which ends hold an icon. Name an icon alone with `aria-label`. */
    icon: Recipe.optional(segmentCaps),
    // A flag has a look for `true` alone, and a segment has one for each: two cases.
    pressed: Recipe.withDefault(
      {
        off: segments.off,
        on: segments.on,
      },
      "off",
    ),
    disabled: disabled,
  },
});
