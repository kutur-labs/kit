// A style module: everything a Toggle can be drawn with, as one recipe. A button that stays
// pressed, with the variant, tone and size every pressable control takes.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import {
  caps,
  control,
  disabled,
  fills,
  focus,
  layered,
  sizes,
  toggled,
  tones,
} from "../design/looks.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  toggle: Part.make("@kutur-kit/effect-ui/Toggle", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
};

/**
 * A toggle: a `Button` of the same variant, tone and size, which keeps a deeper tint while
 * pressed. Its shadow holds its focus ring, so an override themes `layers` and sets no
 * `boxShadow`.
 */
export const toggle = Recipe.make(parts.toggle, {
  base: Look.merge(focus.ring, control.base),
  variants: {
    /**
     * `outline` (default), or `ghost` in a toolbar. A solid or soft control has no look that
     * tells pressed from not, so a toggle has neither.
     */
    variant: Recipe.withDefault({ outline: fills.outline, ghost: fills.ghost }, "outline"),
    /** `neutral` (default), or the tone its pressed tint takes. */
    tone: Recipe.withDefault(tones, "neutral"),
    /** Left out, the size around the toggle: its toolbar's, and `md` on a page. */
    size: Recipe.optional(sizes),
    /** Which ends hold an icon, as a `Button`'s `icon`. Name an icon alone with `aria-label`. */
    icon: Recipe.optional(caps),
    pressed: Recipe.flag(),
    /** Dimmed, and it takes no pointer. */
    disabled: disabled,
  },
  compound: {
    // Forced colors drop tints, so there a pressed toggle takes the system's selection colors.
    pressed: { when: { pressed: true }, by: "variant", looks: toggled },
  },
});
