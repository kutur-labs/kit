// A style module: the bar of a Menubar, as one recipe. A bar as tall as a control, with the
// edge of a field, that holds menus whose triggers are small quiet buttons: the bar's padding is
// what a control leaves around a small one, so each trigger is concentric with the bar.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

import { forced, squircle } from "../design/conds.css.ts";
import { edge, focus, ringed, sizes } from "../design/looks.css.ts";
import { color, ground, layers, radius, shadow, space } from "../design/tokens.css.ts";

/**
 * The bar: a medium control's box around small ones, 4px around each trigger and a corner the
 * triggers' own 4px out. It sets the small size for its menus' triggers. Its edge is a field's
 * hairline, a layer of its shadow, so an override themes `layers` and sets no `boxShadow`.
 *
 * effect/ui/kit makes the bar the tab stop until it has found its triggers, as the server draws
 * it. Focused, it draws the ring inside it, in its padding: its fill is what its triggers' rings
 * leave behind them, so a ring outside would take that fill and not the page's as its gap.
 * Forced colors paint that fill Canvas, as the page, so there its outline is outside it.
 */
export const root = Recipe.make(ringed, {
  base: Look.merge(
    Look.replace(
      focus.inside,
      Look.merge(edge.focusable, Token.theme(layers, { edge: shadow.edge })),
    ),
    sizes.sm,
    Token.theme(ground, { fill: { rest: color.raised, [forced]: Css.system("Canvas") } }),
    Look.make({
      boxSizing: "border-box",
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: space.x1,
      inlineSize: "fit-content",
      paddingBlock: space.x1,
      paddingInline: space.x1,
      borderRadius: { rest: radius.outset, [squircle]: radius.outsetSmooth },
      cornerShape: radius.curve,
      backgroundColor: color.raised,
    }),
  ),
  variants: {
    /** A vertical bar stands its menus under each other, as wide as the widest. */
    orientation: Recipe.withDefault(
      {
        horizontal: Look.empty,
        vertical: Look.make({ flexDirection: "column", alignItems: "stretch" }),
      },
      "horizontal",
    ),
  },
});
