// A style module: the elements of an OTPField. A row of slots, each a field's box as wide as it
// is tall, with one character in its middle.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { coarse } from "../design/conds.css.ts";
import { disabled, field, sizes, themes } from "../design/looks.css.ts";
import { box, layers, size, space } from "../design/tokens.css.ts";

export const parts = {
  // A slot's shadow holds its focus ring, and it has no inline padding: its character is in its
  // middle.
  input: Part.make("@kutur-kit/effect-ui/OtpField.input", Part.noFacts, {
    deny: ["boxShadow", "paddingInlineStart", "paddingInlineEnd"],
    tokens: [...themes, layers],
  }),
  root: Part.make("@kutur-kit/effect-ui/OtpField.root", Part.noFacts, { tokens: themes }),
};

// A slot's side: a control's height, and a finger's target with room for the corners under one.
const side = Css.max(size.height, Css.plus(size.target, space.x2));

/**
 * One row, a gap apart: the slots shrink on a narrow page before they wrap, and under a finger,
 * where each keeps a whole target, they wrap. What effect/ui/kit adds after the slots takes no
 * room.
 */
export const root = Recipe.make(parts.root, {
  base: Look.make({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.gap,
    minInlineSize: 0,
    fontSize: box.font,
    lineHeight: box.line,
  }),
  variants: {
    /** Left out, the size around the field, and `md` on a page. */
    size: Recipe.optional(sizes),
  },
});

/**
 * A slot: a square, down to a pointer's target across where the row does not fit, with its
 * character in the middle in digits of one width, so a code reads as evenly as its slots stand.
 * An input can draw no larger target around itself, and its round corners take the pointer from
 * a square's, so under a finger the slot is 8px larger than the 44px it needs.
 */
export const input = Recipe.make(parts.input, {
  base: Look.merge(
    Look.replace(field.box, Look.make({ paddingInline: 0 })),
    Look.make({
      flexGrow: 0,
      flexShrink: 1,
      flexBasis: side,
      minInlineSize: { rest: size.target, [coarse]: side },
      blockSize: side,
      fontVariantNumeric: "tabular-nums",
      textAlign: "center",
    }),
  ),
  variants: {
    /** The code is wrong: the edge and the focus ring take the danger color. */
    invalid: Recipe.flag(field.invalid),
    disabled: disabled,
  },
});
