// A style module: the element of a CheckboxGroup. Its checkboxes are Checkbox's to draw.
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { choice, sizes, themes } from "../design/looks.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/CheckboxGroup.root", Part.noFacts, { tokens: themes }),
};

/** The checkboxes, each in a `choice.row` with its label, one under the other. */
export const root = Recipe.make(parts.root, {
  base: choice.group,
  variants: {
    /** Left out, the size around the group, and `md` on a page. */
    size: Recipe.optional(sizes),
    /** Side by side, wrapping where they do not fit. */
    inline: Recipe.flag(choice.inline),
  },
});
