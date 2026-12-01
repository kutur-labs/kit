// OTPField: the elements of @effect/ui-kit's OTPField, drawn. A row of slots, each a field's box
// as wide as it is tall, with one character in its middle.

import type { Size } from "./looks.ts";
import type { OTPField } from "@effect/ui-kit/OTPField";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { control, field, focus, sizes } from "./looks.ts";
import { box, radius, size, space } from "./tokens.stylex.ts";

export { OTPField } from "@effect/ui-kit/OTPField";

/** What `OTPField`'s view gets: its parts, and its state as plain values. */
export type OTPFieldParts = Component.Headless.Parts<typeof OTPField>;

// A slot's side: a control's height, and a finger's target with room for the corners under one.
const slot = `max(${size.height}, calc(${size.target} + ${space.x2}))`;

const s = stylex.create({
  // One row, a gap apart: the slots shrink on a narrow page before they wrap, and under a finger,
  // where each keeps a whole target, they wrap. What @effect/ui-kit adds after the slots takes no
  // room.
  root: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.gap,
    minInlineSize: 0,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // A square, down to a pointer's target across where the row does not fit, with its character
  // in the middle in digits of one width, so a code reads as evenly as its slots stand. An input
  // can draw no larger target around itself, and its round corners take the pointer from a
  // square's, so under a finger the slot is 8px larger than the 44px it needs.
  slot: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: slot,
    minInlineSize: { default: size.target, "@media (pointer: coarse)": slot },
    blockSize: slot,
    paddingInline: 0,
    // A square at a control's corner would be a circle: the slot takes the corner of a box 4px
    // inside one, as a chip does.
    borderRadius: {
      default: radius.inset,
      "@supports (corner-shape: squircle)": radius.insetSmooth,
    },
    fontVariantNumeric: "tabular-nums",
    textAlign: "center",
  },
});

/**
 * The `<div>` around the slots, which @effect/ui-kit gives `role="group"`. Name it with a
 * `<label>` whose `for` is the field's `id` prop, such as a `FieldLabel` of a `Field` with the same
 * `id`: it focuses the first slot, and names each slot with its place, as "2 of 6". Give the label
 * an id and the root `aria-labelledby` with it, for a page the server renders: the field would
 * otherwise name the root once mounted, and change the page under hydration.
 */
export const OTPFieldRoot = <Msg>(
  h: Html.H<Msg>,
  otpField: Pick<OTPFieldParts, "root">,
  options: Styled &
    Readonly<{
      /** Left out, the size around the field, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  otpField.root(
    h.div.attrs(
      stylex.attrs(s.root, options.size !== undefined && sizes[options.size], options.style),
    ),
  );

/** One slot, the `index`th from 0. While the code is `invalid`, each slot says so to a reader. */
export const OTPFieldInput = <Msg>(
  h: Html.H<Msg>,
  otpField: Pick<OTPFieldParts, "input" | "disabled">,
  index: number,
  options: Styled<Not<"boxShadow" | "paddingInline">> &
    Readonly<{
      /** The code is wrong: the edge and the focus ring take the danger color. */
      invalid?: boolean | undefined;
    }> = {},
) =>
  otpField.input({
    element: h.input.key(String(index)).attrs({
      "aria-invalid": options.invalid === true ? "true" : undefined,
      ...stylex.attrs(
        focus.ring,
        field.box,
        s.slot,
        options.invalid === true && field.invalid,
        otpField.disabled && control.disabled,
        options.style,
      ),
    }),
    index,
  });
