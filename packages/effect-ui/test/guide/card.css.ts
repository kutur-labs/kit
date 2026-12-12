// A style module of the app: an element of its own, drawn as the library draws its own. One
// recipe an element, made of a shared look, with a contract for a caller's override.

import { surface, themes } from "@kutur-kit/effect-ui/looks";
import { space } from "@kutur-kit/effect-ui/tokens";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

/**
 * The card's contract, named by its key: an element no part owns, where a caller sets any key and
 * themes the package's groups. An override made for it is the card's alone.
 */
export const cardPart = Part.make("app/Card", Part.noFacts, { tokens: themes });

/** A card on the page. */
export const card = Recipe.make(cardPart, {
  base: Look.merge(
    surface.card,
    Look.make({ display: "grid", gap: space.x2, paddingBlock: space.x5, paddingInline: space.x5 }),
  ),
});
