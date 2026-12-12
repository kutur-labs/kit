// A style module: the mark of a Checkbox and the glyph inside it, a recipe each.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { choice, field, layered, themes } from "../design/looks.css.ts";
import { moves, time } from "../design/tokens.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/Checkbox.root", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
  indicator: Part.make("@kutur-kit/effect-ui/Checkbox.indicator", Part.noFacts, { tokens: themes }),
};

// A control that takes no input, by opacity. Its other variant says what its colors draw, and a
// compound with each of its cases says it is inactive. It is no export: drawn alone, the text it fades would
// fall below 4.5:1, and the build reads each export as an element.
const dimmed = Look.merge(Focus.shown({ opacity: 0.5 }), Look.make({ pointerEvents: "none" }));

// A control that takes no input: WCAG 2.2 asks no ratio of it, and its opacity is read so.
const inactive = Look.make({ contrast: Contrast.inactive });

/**
 * The box, the line square: a field's fill in a hairline at rest, the accent once ticked or
 * indeterminate. Its shadow holds its focus ring, so an override sets no `boxShadow`.
 */
export const root = Recipe.make(parts.root, {
  base: choice.mark,
  variants: {
    /** Checked or indeterminate. */
    on: Recipe.flag(choice.on),
    /** The value is wrong: the edge and the focus ring take the danger color. */
    invalid: Recipe.flag(field.invalid),
    readOnly: Recipe.flag(choice.readOnly),
    disabled: Recipe.flag(dimmed),
  },
  compound: {
    // A filled mark is lit from above, as a solid control is, unless its edge says it is invalid.
    lifted: { when: { on: true, invalid: false }, look: choice.lifted },
    // A ticked box that takes no input says so as a disabled one does.
    inactive: { when: { on: true, disabled: true }, look: inactive },
    // And so does one off: its dimmed box says what its colors draw, as the base does not.
    inactiveOff: { when: { on: false, disabled: true }, look: inactive },
  },
});

/**
 * The mark fills the box, and is wiped in from its start once the box is ticked. Only the shown
 * look eases, so a tick that is taken back leaves at once, and under reduced motion it snaps.
 */
export const indicator = Recipe.make(parts.indicator, {
  base: Look.merge(
    Motion.transitions.none,
    Look.make({
      display: "grid",
      placeItems: "center",
      inlineSize: "100%",
      blockSize: "100%",
      clipPath: Css.inset(0, "100%", 0, 0),
    }),
  ),
  variants: {
    shown: Recipe.flag(
      Look.merge(
        Look.make({ clipPath: Css.inset(0) }),
        Motion.transitions(Motion.move("clipPath", moves.fast, time.out)),
      ),
    ),
  },
});
