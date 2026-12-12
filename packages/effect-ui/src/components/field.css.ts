// A style module: the elements of a Field, a recipe each.
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { field, sizes, themes } from "../design/looks.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/Field.root", Part.noFacts, { tokens: themes }),
  label: Part.make("@kutur-kit/effect-ui/Field.label", Part.noFacts, { tokens: themes }),
  description: Part.make("@kutur-kit/effect-ui/Field.description", Part.noFacts, {
    tokens: themes,
  }),
  error: Part.make("@kutur-kit/effect-ui/Field.error", Part.noFacts, { tokens: themes }),
};

/** A field's parts one under the other, a gap apart. */
export const root = Recipe.make(parts.root, {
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

export const label = Recipe.make(parts.label, { base: field.label });

export const description = Recipe.make(parts.description, { base: field.caption });

export const error = Recipe.make(parts.error, { base: field.error });
