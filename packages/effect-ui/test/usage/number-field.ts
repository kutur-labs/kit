// NumberField: a number between a minus and a plus. A drag across its label changes it too.

import type { Html } from "effect/ui/html";

import { field } from "@kutur-kit/effect-ui/looks";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from "@kutur-kit/effect-ui/number-field";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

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
          Style.on(h, "label", field.label).attr("for", "seats").children("Seats"),
          NumberFieldScrubAreaCursor(h, numberField),
        ),
        NumberFieldGroup(h, numberField).children(
          NumberFieldDecrement(h, numberField),
          NumberFieldInput(h, numberField, { part: (element) => element.id("seats") }),
          NumberFieldIncrement(h, numberField),
        ),
      ),
  });
