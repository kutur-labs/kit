// A style module: everything DatePicker's elements can be drawn with. The input is a field with
// the trigger in its end cap, and the popup is a raised surface around Calendar's look.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { coarse } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { popup as popups, reachable, surface, themes } from "../design/looks.css.ts";
import { stray } from "../design/open-in-sight.css.ts";
import { space } from "../design/tokens.css.ts";

export const parts = {
  // effect/ui/kit hides a closed popup with a rule any `display` would beat, and the popup
  // grows from the point its positioner names.
  popup: Part.make("@kutur-kit/ui/DatePicker.popup", Facts.datePopup, {
    deny: ["display", "transformOrigin"],
    tokens: themes,
  }),
  positioner: Part.make("@kutur-kit/ui/DatePicker.positioner", Facts.positioner, {
    deny: ["display"],
    tokens: themes,
  }),
};

/**
 * The popover effect/ui/kit places under the input. Its place is not an override's to set.
 */
export const positioner = Recipe.make(parts.positioner, {
  base: Look.merge(surface.topLayer, popups.kept),
});

/**
 * The raised `<div role="dialog">` around the calendar. Calendar's days take an item's corner,
 * which is the popup's less this padding: the two are concentric, as a list's items are in its
 * popup. effect/ui/kit gives a date picker no transition status, so the popup plays an entry as
 * its popover shows.
 */
export const popup = Recipe.make(parts.popup, {
  base: Look.merge(
    surface.raised,
    reachable,
    Look.make({
      transformOrigin: { rest: Facts.datePopup.vars.transformOrigin, [stray]: "center" },
      position: { [stray]: "fixed" },
      inlineSize: { [stray]: "fit-content" },
      marginInline: { [stray]: "auto" },
    }),
    popups.appears,
    Look.make({
      paddingBlock: space.x1,
      // Seven 44px days, under a finger or at the large size, make the calendar 308px wide: on a
      // narrow screen a 1px padding fits the popup in 320px beside effect/ui/kit's 5px from its
      // edges (WCAG 1.4.10).
      paddingInline: {
        rest: "1px",
        [Cond.and(Cond.minWidth("24rem"), Cond.not(coarse))]: space.x1,
      },
    }),
  ),
  variants: {
    /** Closed: the look the popup leaves to. */
    away: Recipe.flag(popups.gone),
  },
});
