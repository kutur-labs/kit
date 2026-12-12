// A style module: a Form's fields one under the other, and a row for its actions.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { themes } from "../design/looks.css.ts";
import { space } from "../design/tokens.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/Form.root", Part.noFacts, { tokens: themes }),
  actions: Part.make("@kutur-kit/effect-ui/Form.actions", Part.noFacts, { tokens: themes }),
};

/**
 * A column: fields and fieldsets a step further apart than a field's own parts. Another layout,
 * such as a field and its button on one line, is an override.
 */
export const root = Recipe.make(parts.root, {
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
export const actions = Recipe.make(parts.actions, {
  base: Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 }),
});
