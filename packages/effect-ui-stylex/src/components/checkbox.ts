// Checkbox: the elements of effect/ui/kit's Checkbox, drawn. Each takes the view's `h` and the
// parts `Checkbox` hands its view, applies its own part and returns the builder.

import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Checkbox from "effect/ui/kit/Checkbox";

import * as stylex from "@stylexjs/stylex";

import { Check, Minus } from "../design/icons.ts";
import { choice, control, field, focus, motion } from "../design/looks.ts";

export { Checkbox } from "effect/ui/kit/Checkbox";

/** What `Checkbox`'s view gets: its parts, and its state as plain values. */
export type CheckboxParts = Component.Headless.Parts<typeof Checkbox.Checkbox>;

const s = stylex.create({
  // The mark fills the box, and is wiped in from its start once the box is ticked. Only the shown
  // look eases, so a tick that is taken back leaves at once, and under reduced motion it snaps.
  indicator: {
    display: "grid",
    placeItems: "center",
    inlineSize: "100%",
    blockSize: "100%",
    clipPath: "inset(0 100% 0 0)",
    transitionProperty: "none",
  },
  shown: { clipPath: "inset(0)", transitionProperty: "clip-path" },
});

/**
 * The `<span>` inside the box, with its mark: a tick while checked, a dash while indeterminate.
 * It is drawn in every state, so the mark can wipe in.
 */
export const CheckboxIndicator = <Msg>(
  h: Html.H<Msg>,
  checkbox: Pick<CheckboxParts, "indicator" | "checked" | "indeterminate">,
  options: Styled = {},
) =>
  checkbox
    .indicator(
      h.span.attrs(
        stylex.attrs(
          s.indicator,
          motion.move,
          (checkbox.checked || checkbox.indeterminate) && s.shown,
          options.style,
        ),
      ),
    )
    .children(checkbox.indeterminate ? Minus(h) : Check(h));

/**
 * The box, the line square, with its indicator inside: a field's fill in a hairline at rest, the
 * accent once ticked or indeterminate. Name it with a `<label>` whose `for` is its id, in
 * `choice.row` beside it. Pass `element` to stack another part under it, as
 * `field.control(h.button)`.
 */
export const CheckboxRoot = <Msg, R = never>(
  h: Html.H<Msg>,
  checkbox: Pick<
    CheckboxParts,
    "root" | "indicator" | "checked" | "indeterminate" | "disabled" | "readOnly"
  >,
  options: Styled<Not<"boxShadow">> &
    Readonly<{
      /** The value is wrong: the edge and the focus ring take the danger color. */
      invalid?: boolean | undefined;
      element?:
        | Html.Element<Msg, R, Html.EventsOf<"button">, HTMLButtonElement, "button">
        | undefined;
    }> = {},
) =>
  checkbox
    .root(
      (options.element ?? h.button).attrs(
        stylex.attrs(
          focus.ring,
          choice.mark,
          (checkbox.checked || checkbox.indeterminate) && choice.on,
          options.invalid === true && field.invalid,
          checkbox.readOnly && choice.readOnly,
          checkbox.disabled && control.disabled,
          options.style,
        ),
      ),
    )
    .children(CheckboxIndicator(h, checkbox));
