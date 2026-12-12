// A style module: the group of a RadioGroup, a radio's ring and the dot inside it, a recipe
// each.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { calm } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { choice, field, layered, sizes, themes } from "../design/looks.css.ts";
import { moves, pill, time } from "../design/tokens.css.ts";

// A control that takes no input, by opacity. Its other variant says what its colors draw, and a
// compound with each of its cases says it is inactive. It is no export: drawn alone, the text it fades would
// fall below 4.5:1, and the build reads each export as an element.
const dimmed = Look.merge(Focus.shown({ opacity: 0.5 }), Look.make({ pointerEvents: "none" }));

// A control that takes no input: WCAG 2.2 asks no ratio of it, and its opacity is read so.
const inactive = Look.make({ contrast: Contrast.inactive });

export const parts = {
  indicator: Part.make("@kutur-kit/effect-ui/RadioGroup.indicator", Facts.radio.indicator, {
    tokens: themes,
  }),
  root: Part.make("@kutur-kit/effect-ui/RadioGroup.root", Part.noFacts, { tokens: themes }),
  radio: Part.make("@kutur-kit/effect-ui/RadioGroup.radio", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
};

const { "starting-style": starting, "ending-style": ending } = Facts.radio.indicator.states;

/** The radios, each in a `choice.row` with its label, one under the other. */
export const root = Recipe.make(parts.root, {
  base: choice.group,
  variants: {
    /** Left out, the size around the group, and `md` on a page. */
    size: Recipe.optional(sizes),
    /** Side by side, wrapping where they do not fit. */
    inline: Recipe.flag(choice.inline),
  },
});

/**
 * A ring, the line square: a field's fill in a hairline at rest, the accent while picked. Its
 * shadow holds its focus ring, so an override sets no `boxShadow`.
 */
export const radio = Recipe.make(parts.radio, {
  base: choice.round,
  variants: {
    /** Picked. */
    on: Recipe.flag(choice.on),
    /** The group's value is wrong: the edge and the focus ring take the danger color. */
    invalid: Recipe.flag(field.invalid),
    readOnly: Recipe.flag(choice.readOnly),
    disabled: Recipe.flag(dimmed),
  },
  compound: {
    // A filled ring is lit from above, as a solid control is, unless its edge says it is invalid.
    lifted: { when: { on: true, invalid: false }, look: choice.lifted },
    // A picked ring that takes no input says so as a disabled one does.
    inactive: { when: { on: true, disabled: true }, look: inactive },
    // And so does one off: its dimmed box says what its colors draw, as the base does not.
    inactiveOff: { when: { on: false, disabled: true }, look: inactive },
  },
});

// 2/5 of the ring on whole pairs of pixels, so the dot centres on a pixel in a ring of an even
// size.
const dot = Css.round(Css.times("1lh", 0.4), "2px");

/**
 * A dot in the tone's label color. It grows in and fades out; under reduced motion it only
 * fades.
 */
export const indicator = Recipe.make(parts.indicator, {
  base: Look.merge(
    Surface.decor({ fill: "currentColor" }),
    Look.make({
      inlineSize: dot,
      blockSize: dot,
      borderRadius: pill,
      // The dot is the ring's mark, drawn in the ring's color: the ring's colors are checked.
      opacity: { rest: 1, [starting]: 0, [ending]: 0 },
      scale: { rest: 1, [calm]: { rest: 1, [starting]: 0.4, [ending]: 0.4 } },
    }),
    Motion.transitions(
      Motion.fade("opacity", time.fast, time.out),
      Motion.move("scale", moves.fast, time.out),
    ),
  ),
});
