// The look of the input a date is typed in, apart from src/date-field.ts because DateField and
// DatePicker both draw it.
import type { DateFieldStyle } from "@kutur-kit/effect-ui-stylex";

import { base } from "./base.ts";
import { field } from "./field.ts";

/**
 * A text field, as the theme's Input: a hairline on the subtle fill, its edge at 3:1 under the
 * pointer. field.control draws the well of a read-only one from the `readonly` @effect/ui-kit
 * writes on the input, and field.ring the invalid edge a Field gives it.
 */
export const input = (state: Pick<DateFieldStyle.State, "disabled">) => [
  field.control,
  base.hoverEase,
  base.focusRing,
  field.ring,
  state.disabled && base.disabled,
];
