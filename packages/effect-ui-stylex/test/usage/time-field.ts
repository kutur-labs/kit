// TimeField: a time typed into a field, in the locale's 12 or 24 hours and committed on Enter or as
// focus leaves. It is drawn as `Input` is, here inside a `Field` that labels it, with a clock in
// its start cap.

import type { Html } from "effect/ui/html";

import { Field, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui-stylex/field";
import { ClockIcon } from "@kutur-kit/effect-ui-stylex/icons";
import { TimeField, TimeFieldInput, type TimeOfDay } from "@kutur-kit/effect-ui-stylex/time-field";

export const Opening = <Msg>(
  h: Html.H<Msg>,
  time: TimeOfDay | null,
  committed: (time: TimeOfDay | null) => Msg,
) =>
  Field(h, {
    props: {},
    view: (field) =>
      TimeField(h, {
        props: { value: time, locale: "en-GB", name: "opens" },
        onEmit: { Committed: (event) => committed(event.time) },
        view: (timeField) =>
          FieldRoot(h, field).children(
            FieldLabel(h, field).children("Opens at"),
            TimeFieldInput(h, timeField, {
              element: field.control(h.input),
              leading: ClockIcon(h),
            }),
          ),
      }),
  });
