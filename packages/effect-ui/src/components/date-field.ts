import type { Through } from "../internal/through.ts";
// DateField: the input of effect/ui/kit's DateField, drawn as `Input` draws its own: a field's
// box, with an icon or a button in either cap.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiDateField from "effect/ui/kit/DateField";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";

import { type dateInput, digits } from "./date-field.css.ts";
import { input } from "./input.css.ts";
import { adornedBy, InputFrame, type InputLook } from "./input.ts";

export { DateField } from "effect/ui/kit/DateField";

/** What `DateField`'s view gets: its part, its `value`, `inputValue` and `pattern`, and its state. */
export type DateFieldParts = Component.Headless.Parts<typeof UiDateField.DateField>;

/**
 * What `DateFieldInput`, `TimeFieldInput` and `DatePickerInput` take, beside the parts: an
 * `Input`'s look, with `part` for a part the `<input>` goes through first, as a field's `control`.
 * The digits' width is the input's own, so `inputStyle` sets no `fontVariantNumeric`.
 */
export type DateInputOptions<Msg, R = never> = Omit<InputLook<Msg, R>, "inputStyle"> & {
  readonly inputStyle?: Part.OverrideOf<typeof dateInput>;
};

/** What draws a typed value: the part of its `<input>`, the pattern it reads and its state. */
export interface Typed<Msg> {
  readonly input: Through<Msg, "input">;
  readonly pattern: string;
  readonly disabled: boolean;
}

/**
 * The `<input>` of a component that reads what is typed by a pattern, drawn as `Input` is, in a
 * box that fills its container: DateField's, TimeField's and DatePicker's. Its placeholder is
 * the pattern, unless the caller chains another.
 */
export const PatternInput = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "input" | "span">,
  typed: Typed<Msg>,
  options: DateInputOptions<Msg, R> = {},
) => {
  const { size, invalid, leading, trailing, style, inputStyle, part } = options;
  const disabled = typed.disabled;

  return Style.on(h, "input", input, {
    props: {
      adorned: adornedBy(leading !== undefined, trailing !== undefined),
      invalid,
      disabled,
    },
    override: Override.compose(digits, inputStyle),
    part: (element) =>
      typed.input(
        (part === undefined ? element : part(element)).attr("placeholder", typed.pattern),
      ),
    wrap: (drawn) => InputFrame(h, drawn, { size, leading, trailing, style, disabled }),
  });
};

/**
 * The `<input>` a date is typed in, drawn as `Input` is, in a box that fills its container. Its
 * placeholder is the locale's pattern, such as `dd/mm/yyyy`, unless the caller chains another.
 * In a `Field`, pass `part: field.control` and `invalid: field.invalid`.
 */
export const DateFieldInput = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "input" | "span">,
  dateField: Pick<DateFieldParts, "input" | "pattern" | "disabled">,
  options: DateInputOptions<Msg, R> = {},
) => PatternInput(h, dateField, options);
