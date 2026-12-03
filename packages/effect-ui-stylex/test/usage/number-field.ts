// NumberField: a number between a minus and a plus. A drag across its label changes it too.

import type { Html } from "effect/ui/html";

import { field } from "@kutur-kit/effect-ui-stylex/looks";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from "@kutur-kit/effect-ui-stylex/number-field";
import * as stylex from "@stylexjs/stylex";

export const Seats = <Msg>(
  h: Html.H<Msg>,
  seats: number | null,
  updated: (seats: number | null) => Msg,
) =>
  NumberField(h, {
    props: { value: seats, min: 1, max: 5, name: "seats" },
    onEmit: { Updated: (event) => updated(event.value), Committed: () => undefined },
    view: (numberField) =>
      NumberFieldRoot(h, numberField).children(
        NumberFieldScrubArea(h, numberField).children(
          h.label.attrs({ for: "seats", ...stylex.attrs(field.label) }).children("Seats"),
          NumberFieldScrubAreaCursor(h, numberField),
        ),
        NumberFieldGroup(h, numberField).children(
          NumberFieldDecrement(h, numberField),
          NumberFieldInput(h, numberField, { element: h.input.id("seats") }),
          NumberFieldIncrement(h, numberField),
        ),
      ),
  });
