// A style module: a Form's fields one under the other, and a row for its actions.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { free } from "../design/looks.css.ts";
import { space } from "../design/tokens.css.ts";

/**
 * A column: fields and fieldsets a step further apart than a field's own parts. Another layout,
 * such as a field and its button on one line, is an override.
 */
export const root = Recipe.make(free, {
  base: Look.make({
    display: "grid",
    gap: space.x5,
    minInlineSize: 0,
    marginBlock: 0,
    marginInline: 0,
  }),
});

/**
 * The buttons that act on the form, and what a submit reports beside them. They wrap where they
 * do not fit.
 */
export const actions = Recipe.make(free, {
  base: Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 }),
});
