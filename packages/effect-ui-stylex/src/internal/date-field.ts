// What DateFieldStyle shares with DatePickerStyle: a DatePicker draws a DateField and hands its view
// the DateField's own `input` part, with the DateField's attributes.
import type { State } from "../date-field-style.ts";
import type { Attributes } from "./styled.ts";

import { has } from "./state.ts";

/** The state of a DateField's input, and so of a DatePicker's. */
export const inputState = (attributes: Attributes): State => ({
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
  required: has(attributes, "data-required"),
});
