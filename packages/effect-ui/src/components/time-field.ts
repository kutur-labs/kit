// TimeField: the input of effect/ui/kit's TimeField, drawn as `Input` draws its own: a field's
// box, with an icon or a button in either cap. DateField's input is drawn the same way.
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiTimeField from "effect/ui/kit/TimeField";

import { PatternInput, type DateInputOptions } from "./date-field.ts";

export { TimeField, TimeOfDay } from "effect/ui/kit/TimeField";

/** What `TimeField`'s view gets: its part, its `value`, `inputValue` and `pattern`, and its state. */
export type TimeFieldParts = Component.Headless.Parts<typeof UiTimeField.TimeField>;

/** What `TimeFieldInput` takes, beside the parts: what `DateFieldInput` takes. */
export type TimeInputOptions<Msg, R = never> = DateInputOptions<Msg, R>;

/**
 * The `<input>` a time is typed in, drawn as `Input` is, in a box that fills its container. Its
 * placeholder is the locale's pattern, such as `hh:mm` or `hh:mm am`, unless the caller chains
 * another. In a `Field`, pass `part: field.control` and `invalid: field.invalid`.
 */
export const TimeFieldInput = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "input" | "span">,
  timeField: Pick<TimeFieldParts, "input" | "pattern" | "disabled">,
  options: TimeInputOptions<Msg, R> = {},
) => PatternInput(h, timeField, options);
