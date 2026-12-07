// A style module: the elements of a Field, a recipe each.
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { field, free, sizes } from "../design/looks.css.ts";

/** A field's parts one under the other, a gap apart. */
export const root = Recipe.make(free, {
  base: field.root,
  variants: {
    /**
     * The size of every part: the label and the caption are indented to where an icon in the
     * control's cap starts, which the control's size sets. Left out, the size around the field,
     * and `md` on a page.
     */
    size: Recipe.optional(sizes),
  },
});

export const label = Recipe.make(free, { base: field.label });

export const description = Recipe.make(free, { base: field.caption });

export const error = Recipe.make(free, { base: field.error });
