// A style module: the element of a CheckboxGroup. Its checkboxes are Checkbox's to draw.
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { choice, free, sizes } from "../design/looks.css.ts";

/** The checkboxes, each in a `choice.row` with its label, one under the other. */
export const root = Recipe.make(free, {
  base: choice.group,
  variants: {
    /** Left out, the size around the group, and `md` on a page. */
    size: Recipe.optional(sizes),
    /** Side by side, wrapping where they do not fit. */
    inline: Recipe.flag(choice.inline),
  },
});
