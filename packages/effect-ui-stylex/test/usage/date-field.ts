// DateField: a date typed into a field, read in the order of the locale and committed on Enter or
// as focus leaves. It is drawn as `Input` is, here inside a `Field` that labels it.

import type { DateTime } from "effect";
import type { Html } from "effect/ui/html";

import { DateField, DateFieldInput } from "@kutur-kit/effect-ui-stylex/date-field";
import { Field, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui-stylex/field";

export const Birthday = <Msg>(
  h: Html.H<Msg>,
  date: DateTime.Utc | null,
  committed: (date: DateTime.Utc | null) => Msg,
) =>
  Field(h, {
    props: {},
    view: (field) =>
      DateField(h, {
        props: { value: date, locale: "en-GB", name: "birthday" },
        onEmit: { Committed: (event) => committed(event.date) },
        view: (dateField) =>
          FieldRoot(h, field).children(
            FieldLabel(h, field).children("Birthday"),
            DateFieldInput(h, dateField, { element: field.control(h.input) }),
          ),
      }),
  });
