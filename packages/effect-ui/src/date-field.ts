// DateField: the input of effect/ui/kit's DateField, drawn as `Input` draws its own: a field's
// box, with an icon or a button in either cap.

import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as DateField from "effect/ui/kit/DateField";

import * as stylex from "@stylexjs/stylex";

import { InputFrame, inputStyles, type InputLook } from "./input.ts";

export { DateField } from "effect/ui/kit/DateField";

/** What `DateField`'s view gets: its part, its `value`, `inputValue` and `pattern`, and its state. */
export type DateFieldParts = Component.Headless.Parts<typeof DateField.DateField>;

const s = stylex.create({
  // The digits keep one width, so a date does not shift as it is typed.
  date: { fontVariantNumeric: "tabular-nums" },
});

/** What `DateFieldInput` and `DatePickerInput` take, beside the parts. */
export type DateInputOptions<Msg, R = never> = InputLook<Msg, R> &
  Readonly<{
    /** The caller's `h.input`, to stack a part under it, as `field.control(h.input)`. */
    element?:
      | Html.VoidElement<Msg, R, Html.EventsOf<"input">, HTMLInputElement, "input">
      | undefined;
  }>;

/**
 * The `<input>` a date is typed in, drawn as `Input` is, in a box that fills its container. Its
 * placeholder is the locale's pattern, such as `dd/mm/yyyy`, unless the caller chains another.
 * In a `Field`, pass `element: field.control(h.input)` and `invalid: field.invalid`.
 */
export const DateFieldInput = <Msg, R = never>(
  h: Html.H<Msg>,
  dateField: Pick<DateFieldParts, "input" | "pattern" | "disabled">,
  options: DateInputOptions<Msg, R> = {},
) => {
  const { size, invalid, leading, trailing, style, inputStyle, element } = options;
  const disabled = dateField.disabled;

  return dateField
    .input(
      (element ?? h.input).attrs({
        placeholder: dateField.pattern,
        ...stylex.attrs(
          inputStyles({
            leading: leading !== undefined,
            trailing: trailing !== undefined,
            invalid,
            disabled,
          }),
          s.date,
          inputStyle,
        ),
      }),
    )
    .forward((node) => InputFrame(h, node, { size, leading, trailing, style, disabled }));
};
