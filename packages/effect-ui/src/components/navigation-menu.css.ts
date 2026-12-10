// A style module: everything NavigationMenu's elements can be drawn with, a recipe each. A row
// or a column of links, the one to the page being shown filled.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { forced } from "../design/conds.css.ts";
import { control, focus, free, ringed, segments, sizes, tones } from "../design/looks.css.ts";
import { color, space } from "../design/tokens.css.ts";

/** The `<nav>` landmark. */
export const root = Recipe.make(free, { base: Look.make({ minInlineSize: 0 }) });

/**
 * The links side by side, on as many lines as they need. A `<ul>`, whose marks, margin and
 * padding the browser sets.
 */
export const list = Recipe.make(free, {
  base: Look.make({
    display: "flex",
    flexWrap: "wrap",
    gap: space.x1,
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: 0,
    listStyleType: "none",
  }),
  variants: {
    /** `vertical` stands the links under each other, each as wide as the column. */
    orientation: Recipe.withDefault(
      {
        horizontal: Look.empty,
        vertical: Look.make({ flexDirection: "column", flexWrap: "nowrap" }),
      },
      "horizontal",
    ),
    /** Left out, the size around the menu, and `md` on a page. */
    size: Recipe.optional(sizes),
  },
});

/** The `<li>` around one link. */
export const item = Recipe.make(free, { base: Look.make({ display: "flex" }) });

/**
 * A ghost button whose label is quiet until the pointer or the page names it. It fills its
 * item, so a column's links are as wide as each other, and starts its label where a button
 * does. Its shadow holds its focus ring.
 */
export const link = Recipe.make(ringed, {
  base: Look.merge(
    Look.replace(
      Look.merge(focus.ring, control.base, tones.neutral, segments.off),
      Look.make({ justifyContent: "flex-start" }),
    ),
    Look.make({ flexGrow: 1 }),
  ),
  variants: {
    /**
     * The link to the page being shown: filled as a ghost button under the pointer, in the
     * text's color. Forced colors drop fills, so there it takes the system's selection colors.
     */
    active: Recipe.flag(
      Look.merge(
        Surface.own({
          name: "navActive",
          fill: { rest: color.toneSoft, [forced]: Css.system("Highlight") },
          ink: { rest: color.fg, [forced]: Css.system("HighlightText") },
        }),
        Look.make({
          forcedColorAdjust: "none",
        }),
      ),
    ),
  },
});
