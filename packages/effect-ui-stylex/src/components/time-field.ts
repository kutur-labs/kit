// TimeField: the input of effect/ui/kit's TimeField, drawn as `Input` draws its own: a field's
// box, with an icon or a button in either cap. DateField's input is drawn the same way.

import type { DateInputOptions } from "./date-field.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as TimeField from "effect/ui/kit/TimeField";

import * as stylex from "@stylexjs/stylex";

import { InputFrame, inputStyles } from "./input.ts";

export { TimeField, TimeOfDay } from "effect/ui/kit/TimeField";

/** What `TimeField`'s view gets: its part, its `value`, `inputValue` and `pattern`, and its state. */
export type TimeFieldParts = Component.Headless.Parts<typeof TimeField.TimeField>;

/** What `TimeFieldInput` takes, beside the parts: what `DateFieldInput` takes. */
export type TimeInputOptions<Msg, R = never> = DateInputOptions<Msg, R>;

const s = stylex.create({
  // The digits keep one width, so a time does not shift as it is typed.
  time: { fontVariantNumeric: "tabular-nums" },
});

/**
 * The `<input>` a time is typed in, drawn as `Input` is, in a box that fills its container. Its
 * placeholder is the locale's pattern, such as `hh:mm` or `hh:mm am`, unless the caller chains
 * another. In a `Field`, pass `element: field.control(h.input)` and `invalid: field.invalid`.
 */
export const TimeFieldInput = <Msg, R = never>(
  h: Html.H<Msg>,
  timeField: Pick<TimeFieldParts, "input" | "pattern" | "disabled">,
  options: TimeInputOptions<Msg, R> = {},
) => {
  const { size, invalid, leading, trailing, style, inputStyle, element } = options;
  const disabled = timeField.disabled;

  return timeField
    .input(
      (element ?? h.input).attrs({
        placeholder: timeField.pattern,
        ...stylex.attrs(
          inputStyles({
            leading: leading !== undefined,
            trailing: trailing !== undefined,
            invalid,
            disabled,
          }),
          s.time,
          inputStyle,
        ),
      }),
    )
    .forward((node) => InputFrame(h, node, { size, leading, trailing, style, disabled }));
};
