// A style module: everything a Button can be drawn with, as one recipe. A variant, a tone and a
// size, the same three names every pressable control of the package takes.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import {
  caps,
  control,
  disabled,
  fills,
  focus,
  held,
  layered,
  sizes,
  tones,
} from "../design/looks.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  button: Part.make("@kutur-kit/effect-ui/Button", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
};

/**
 * A button. Draw another element with it, as a link that reads as a button:
 * `Style.on(h, "a", button, { props })`. `Recipe.part(button)` is its contract: the button's
 * shadow holds its focus ring, so an override themes `layers` and sets no `boxShadow`.
 */
export const button = Recipe.make(parts.button, {
  base: Look.merge(focus.ring, control.base),
  variants: {
    /** `solid` for the one main action of a view, `outline` (default) for the rest. */
    variant: Recipe.withDefault(fills, "outline"),
    /** `neutral` (default), `accent` for the brand's action, `danger` for one that destroys. */
    tone: Recipe.withDefault(tones, "neutral"),
    /** Left out, the size around the button: its field's or its toolbar's, and `md` on a page. */
    size: Recipe.optional(sizes),
    /**
     * Which ends hold an icon: `start`, `end`, `both`, or `only` for one icon and no label, which
     * `aria-label` then names. That end's padding is the cap, so the icon is concentric with the
     * corner and an icon alone makes a square.
     */
    icon: Recipe.optional(caps),
    /**
     * Keeps the look it has under the pointer: the trigger of an open popup, a pressed toggle.
     * Pass the value effect/ui/kit gives the view, as `active: dialog.open`.
     */
    active: Recipe.flag(),
    /** Dimmed, and it takes no pointer. */
    disabled: disabled,
  },
  compound: {
    held: { when: { active: true }, by: "variant", looks: held },
  },
});
