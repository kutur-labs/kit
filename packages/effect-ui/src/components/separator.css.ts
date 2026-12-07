// A style module: the hairline a Separator is drawn with, as one recipe.
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { free, rule } from "../design/looks.css.ts";

/**
 * A hairline in the color of the page's quiet lines: across its container, or as tall as the flex
 * or grid row it stands in. It sets no margin, so the gap around it is its container's.
 */
export const separator = Recipe.make(free, {
  base: rule.line,
  variants: {
    orientation: Recipe.withDefault(
      { horizontal: rule.horizontal, vertical: rule.vertical },
      "horizontal",
    ),
  },
});
