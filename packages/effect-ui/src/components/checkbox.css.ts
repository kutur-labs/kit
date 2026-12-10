// A style module: the mark of a Checkbox and the glyph inside it, a recipe each.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { choice, control, field, free, motion, ringed } from "../design/looks.css.ts";

/**
 * The box, the line square: a field's fill in a hairline at rest, the accent once ticked or
 * indeterminate. Its shadow holds its focus ring, so an override sets no `boxShadow`.
 */
export const root = Recipe.make(ringed, {
  base: choice.mark,
  variants: {
    /** Checked or indeterminate. */
    on: Recipe.flag(choice.on),
    /** The value is wrong: the edge and the focus ring take the danger color. */
    invalid: Recipe.flag(field.invalid),
    readOnly: Recipe.flag(choice.readOnly),
    disabled: Recipe.flag(control.dimmed),
  },
  compound: {
    // A filled mark is lit from above, as a solid control is, unless its edge says it is invalid.
    lifted: { when: { on: true, invalid: false }, look: choice.lifted },
    // A ticked box that takes no input says so as a disabled one does.
    inactive: { when: { on: true, disabled: true }, look: control.inactive },
  },
});

/**
 * The mark fills the box, and is wiped in from its start once the box is ticked. Only the shown
 * look eases, so a tick that is taken back leaves at once, and under reduced motion it snaps.
 */
export const indicator = Recipe.make(free, {
  base: Look.merge(
    motion.move,
    Look.make({
      display: "grid",
      placeItems: "center",
      inlineSize: "100%",
      blockSize: "100%",
      clipPath: Css.inset(0, "100%", 0, 0),
      transitionProperty: "none",
    }),
  ),
  variants: {
    shown: Recipe.flag(
      Look.make({ clipPath: Css.inset(0), transitionProperty: Css.props("clipPath") }),
    ),
  },
});
