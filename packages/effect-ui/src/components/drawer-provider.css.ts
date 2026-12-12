// A style module: the page behind the drawers below a DrawerProvider, a recipe an element. While
// a drawer shows, the page steps back from it, with a modal surface's corners, over a dim; a
// swipe brings it forward as the drawer goes.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { reduced } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { themes } from "../design/looks.css.ts";
import { color, ground, radius, time } from "../design/tokens.css.ts";

export const parts = {
  // The step back is the recipe's.
  indent: Part.make("@kutur-kit/effect-ui/DrawerProvider.indent", Facts.drawerIndent, {
    deny: [
      "scale",
      "borderStartStartRadius",
      "borderStartEndRadius",
      "borderEndStartRadius",
      "borderEndEndRadius",
    ],
    tokens: themes,
  }),
  // The dim covers the page: nothing of it is a caller's.
  background: Part.make("@kutur-kit/effect-ui/DrawerProvider.background", Part.noFacts, {
    allow: [],
    tokens: themes,
  }),
};

// A drawer's time in, which the page keeps as it steps back.
const entering = Css.times(time.slow, 2);

// How far the page behind an open drawer shrinks, less as a swipe moves the drawer away.
const stepped = Css.minus(
  1,
  Css.times(Css.minus(1, Facts.drawerIndent.vars.drawerSwipeProgress), 0.04),
);

/**
 * The page around an open drawer. Positioned and filled, so the provider's background shows
 * only around it once it has stepped back.
 */
export const indent = Recipe.make(parts.indent, {
  base: Look.merge(
    Surface.make(ground, {
      label: "indent",
      fill: color.bg,
      ink: color.fg,
    }),
    Look.make({
      position: "relative",
      // The page itself, which every element of it lies on.
      transformOrigin: Css.xy("50%", "0%"),
    }),
    Motion.transitions(
      Motion.move(Css.props("scale", "borderRadius"), Motion.calmed(entering), time.out),
    ),
  ),
  variants: {
    /** A drawer shows: the page steps back, with a modal surface's corners. Not under reduced motion. */
    active: Recipe.flag(
      Look.make({
        borderRadius: { rest: radius.modal, [reduced]: 0 },
        scale: { rest: stepped, [reduced]: "none" },
      }),
    ),
  },
});

/** Behind the page: the dim that shows around it once it has stepped back. */
export const background = Recipe.make(parts.background, {
  base: Look.merge(
    Surface.decor({ fill: color.scrim }),
    Look.make({
      position: "fixed",
      insetBlock: 0,
      insetInline: 0,
      opacity: 0,
      pointerEvents: "none",
    }),
    Motion.transitions(Motion.fade("opacity", entering, time.out)),
  ),
  variants: { active: Recipe.flag(Look.make({ opacity: 1 })) },
});
