// A style module: everything a Button can be drawn with, as one value.
import * as Look from "../../../src/Look.ts";
import * as Recipe from "../../../src/Recipe.ts";
import { caps, control, fills, focus, held, ringed, sizes, tones } from "../looks.css.ts";

export const button = Recipe.make(ringed, {
  base: Look.merge(focus.ring, control.base),
  variants: {
    variant: Recipe.withDefault(fills, "outline"),
    tone: Recipe.withDefault(tones, "neutral"),
    size: Recipe.optional(sizes),
    icon: Recipe.optional(caps),
    active: Recipe.flag(),
    disabled: Recipe.flag(control.disabled),
  },
  compound: {
    // Held down by something else: a pressed toggle, an open menu's trigger.
    held: { when: { active: true }, by: "variant", looks: held },
  },
});
