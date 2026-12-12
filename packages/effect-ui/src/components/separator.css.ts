// A style module: the hairline a Separator is drawn with, as one recipe.
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { rule, themes } from "../design/looks.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  separator: Part.make("@kutur-kit/effect-ui/Separator", Part.noFacts, { tokens: themes }),
};

/**
 * A hairline in the color of the page's quiet lines: across its container, or as tall as the flex
 * or grid row it stands in. It sets no margin, so the gap around it is its container's.
 */
export const separator = Recipe.make(parts.separator, {
  base: rule.line,
  variants: {
    orientation: Recipe.withDefault(
      { horizontal: rule.horizontal, vertical: rule.vertical },
      "horizontal",
    ),
  },
});
