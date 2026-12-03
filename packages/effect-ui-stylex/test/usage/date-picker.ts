// DatePicker: a date typed, or picked from a calendar. Its trigger lies in the input's end cap,
// and `DatePickerContent` draws the calendar in a popup under the field.

import type { DateTime } from "effect";
import type { Html } from "effect/ui/html";

import {
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from "@kutur-kit/effect-ui-stylex/date-picker";
import { field } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";

export const Due = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{
    date: DateTime.Utc | null;
    open: boolean;
    month: DateTime.Utc;
    today: DateTime.Utc;
  }>,
  on: Readonly<{
    picked: (date: DateTime.Utc | null) => Msg;
    opened: Msg;
    closed: Msg;
    turned: (month: DateTime.Utc) => Msg;
  }>,
) =>
  DatePicker(h, {
    props: {
      value: model.date,
      open: model.open,
      month: model.month,
      today: model.today,
      locale: "en-GB",
      sideOffset: 6,
    },
    onEmit: {
      Picked: (event) => on.picked(event.date),
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      RequestedMonth: (event) => on.turned(event.month),
    },
    view: (picker) =>
      h.div.attrs(stylex.attrs(field.root)).children(
        h.label.attrs({ for: "due", ...stylex.attrs(field.label) }).children("Due date"),
        DatePickerInput(h, picker, {
          trailing: DatePickerTrigger(h, picker, { label: "Choose the due date" }),
        }).attr("id", "due"),
        DatePickerContent(h, picker, { label: "Due date" }),
      ),
  });
