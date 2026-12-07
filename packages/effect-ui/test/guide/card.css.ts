// A style module of the app: an element of its own, drawn as the library draws its own. One
// recipe an element, made of a shared look, with a contract for a caller's override.

import { free, surface } from "@kutur-kit/effect-ui/looks";
import { space } from "@kutur-kit/effect-ui/tokens";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

/** A card on the page. `free` is the contract of an element no part owns: a caller sets any key. */
export const card = Recipe.make(free, {
  base: Look.merge(
    surface.card,
    Look.make({ display: "grid", gap: space.x2, paddingBlock: space.x5, paddingInline: space.x5 }),
  ),
});
