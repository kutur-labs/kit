// A style module: everything Select's elements can be drawn with, a recipe each.
import type * as Css from "@kutur-kit/strict-css/Css";

import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import {
  anchored,
  disabled,
  field,
  focus,
  free,
  list,
  listBox,
  motion,
  origin,
  positioned,
  ringed,
  sizes,
  surface,
  surfaces,
  themes,
} from "../design/looks.css.ts";
import { color, time } from "../design/tokens.css.ts";

const parts = {
  // effect/ui/kit hides a closed popup with a rule any `display` would beat, and the popup
  // scrolls its items.
  popup: Part.make(Facts.select.popup, {
    deny: ["display", "overflowInline", "overflowBlock"],
    tokens: themes,
  }),
};

export const label = Recipe.make(free, { base: field.label });

/**
 * A field that is pressed, not typed in: the value starts at its start cap and the chevron sits
 * in its end cap. It does not shrink under a press, as a button does.
 */
export const trigger = Recipe.make(ringed, {
  base: Look.merge(
    Look.replace(
      field.control,
      Look.merge(
        Focus.shown({ scale: "none" }),
        Look.make({ justifyContent: "space-between", minInlineSize: "10rem" }),
      ),
    ),
    Look.make({ textAlign: "start" }),
  ),
  variants: {
    /** Left out, the size around the trigger, and `md` on a page. */
    size: Recipe.optional(sizes),
    open: Recipe.flag(),
    /** The field's value is wrong: the edge and the focus ring take the danger color. */
    invalid: Recipe.flag(field.invalid),
    disabled: disabled,
  },
  compound: {
    // An open field keeps the edge it has under the pointer, unless its own says it is invalid.
    held: { when: { open: true, invalid: false }, look: field.held },
  },
});

// A long label ends in an ellipsis rather than pushing the chevron out. The placeholder's own
// quieter color lies on the trigger's field fill, which it names.
export const value = Recipe.make(free, {
  base: Look.make({ flexGrow: 1, minInlineSize: 0, overflow: "hidden", textOverflow: "ellipsis" }),
  variants: {
    placeholder: Recipe.flag(Look.make({ on: [surfaces.field], color: color.fgMuted })),
  },
});

export const icon = Recipe.make(free, {
  base: Look.merge(list.mark, motion.turn),
  variants: { open: Recipe.flag(motion.turned) },
});

export const positioner = Recipe.make(positioned, {
  base: Look.merge(surface.topLayer, anchored),
});

// A transition of the fade alone, for a list laid over its trigger.
const fading = (duration: Css.Value<"time", Css.TokenRead<"effectUiScale">>) =>
  Motion.transitions(Motion.fade("opacity", duration));

export const popup = Recipe.make(parts.popup, {
  base: Look.merge(surface.raised, origin, motion.pop, listBox),
  variants: {
    size: Recipe.optional(sizes),
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.merge(motion.hidden, motion.brisk)),
    /** Over its trigger, where it has no side to grow from. */
    unscaled: Recipe.flag(motion.unscaled),
  },
  compound: {
    shrunk: { when: { away: true, unscaled: false }, look: motion.shrunk },
    // Over its trigger it only fades: effect/ui/kit measures the side after the first frame, and
    // the scale it leaves would be a transition too.
    faded: { when: { away: false, unscaled: true }, look: fading(time.fast) },
    fadedAway: { when: { away: true, unscaled: true }, look: fading(time.instant) },
  },
});

export const item = Recipe.make(ringed, {
  base: Look.merge(list.item, focus.inside),
  variants: {
    highlighted: Recipe.flag(list.highlightedFocused),
    disabled: disabled,
  },
});

export const itemText = Recipe.make(free, { base: list.itemText });

export const itemIndicator = Recipe.make(free, {
  base: list.mark,
});

export const group = Recipe.make(free, { base: list.group });

export const groupLabel = Recipe.make(free, { base: list.label });

export const separator = Recipe.make(free, { base: list.separator });
