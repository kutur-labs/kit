// A style module: the elements of a Fieldset, a recipe each. A group of fields under a legend,
// with no frame: the legend heads the group and space sets it apart from the next.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { sizes, themes } from "../design/looks.css.ts";
import { box, color, font, size, space } from "../design/tokens.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/Fieldset.root", Part.noFacts, { tokens: themes }),
  legend: Part.make("@kutur-kit/effect-ui/Fieldset.legend", Part.noFacts, { tokens: themes }),
};

/**
 * The fields one under the other, further apart than a field's own parts, so each field reads
 * as one. The browser's frame, padding and minimum width of a `<fieldset>` go.
 */
export const root = Recipe.make(parts.root, {
  base: Look.make({
    display: "grid",
    gap: space.x5,
    minInlineSize: 0,
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: 0,
    borderStyle: "none",
  }),
  variants: {
    /**
     * The size of every field inside: its labels, controls and captions, and the legend's
     * indent. Left out, the size around the fieldset, and `md` on a page.
     */
    size: Recipe.optional(sizes),
  },
});

/**
 * The group's name: at the size of the labels under it, set off by weight alone, and indented
 * as they are, so the legend, the labels and the icons in the controls share one edge.
 */
export const legend = Recipe.make(parts.legend, {
  base: Look.make({
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: size.cap,
    color: color.fg,
    fontSize: box.font,
    fontWeight: font.medium,
    lineHeight: box.line,
  }),
});
