// The DateField page: a date typed into a field like every other, in a Field with its label and
// caption, in another locale's order, and in its states.

import { DateField, DateFieldInput } from "@kutur-kit/effect-ui-stylex/date-field";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { CalendarIcon } from "@kutur-kit/effect-ui-stylex/icons";
import { text } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { day, long } from "../dates.ts";
import { pageHeader, section, stack } from "../kit.ts";

const Which = Schema.Literals(["back", "arrival", "start"]);

type Which = typeof Which.Type;

const DateFieldPageMessage = UiSchema.TaggedEnum({
  Committed: { field: Which, date: Schema.NullOr(Schema.DateTimeUtc) },
});

const s = stylex.create({
  column: { display: "grid", gap: space.x4, inlineSize: "100%", maxInlineSize: "18rem" },
  columns: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 48rem)": "minmax(0, 1fr)",
    },
    gap: space.x4,
    alignItems: "start",
    inlineSize: "100%",
  },
});

const Dates = Schema.Struct({
  back: Schema.NullOr(Schema.DateTimeUtc),
  arrival: Schema.NullOr(Schema.DateTimeUtc),
  start: Schema.NullOr(Schema.DateTimeUtc),
});

/** DateField's page. */
export const DateFieldPage = Html.component({
  name: "DateFieldPage",
  model: Dates,
  message: DateFieldPageMessage,
}).make({
  init: () => ({ back: null, arrival: day("2026-11-26"), start: day("2026-11-02") }),

  update: {
    Committed: ($, { field, date }) => $.evolve({ [field]: () => date }),
  },

  view: (h, model) => {
    // A date field in a Field, with its label, its caption and the error a check gives it.
    const dated = (
      which: Which,
      options: Readonly<{
        label: string;
        caption: string;
        locale?: string;
        invalid?: boolean;
        error?: string;
        disabled?: boolean;
        readOnly?: boolean;
      }>,
    ) =>
      Field(h, {
        key: which,
        props: { invalid: options.invalid, disabled: options.disabled, described: true },
        view: (field) =>
          DateField(h, {
            props: {
              value: model[which],
              locale: options.locale ?? "en-GB",
              disabled: field.disabled,
              readOnly: options.readOnly,
            },
            onEmit: {
              Committed: ({ date }) => DateFieldPageMessage.Committed({ field: which, date }),
            },
            view: (dateField) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children(options.label),
                DateFieldInput(h, dateField, {
                  element: field.control(h.input),
                  invalid: field.invalid,
                  leading: CalendarIcon(h),
                }),
                FieldDescription(h, field).children(options.caption),
                options.error === undefined
                  ? undefined
                  : FieldError(h, field)?.children(options.error),
              ),
          }),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/date-field",
        title: "DateField",
        lead: "effect/ui/kit's DateField, drawn as Input is: a date typed into a field, read in the locale's order and committed on Enter or as focus leaves.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "In a Field",
          caption:
            "The placeholder is the locale's pattern. A date that does not exist goes back to the one the field holds as focus leaves. ISO dates are read too.",
          code: "DateField(h, { props: { value, locale }, onEmit, view: (dateField) => DateFieldInput(h, dateField, { element: field.control(h.input), leading: CalendarIcon(h) }) })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            dated("back", { label: "Return", caption: "The day you fly home." }),
            h.output
              .attrs(stylex.attrs(text.muted))
              .children(model.back === null ? "No return date." : `Back on ${long(model.back)}.`),
          ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "Locales and states",
          caption:
            "Another locale reads and writes the month first. Invalid takes the danger edge and ring; read-only keeps the focus; disabled dims the field.",
          code: 'DateField(h, { props: { value, locale: "en-US", readOnly: true }, … })',
        },
        h.div.attrs(stylex.attrs(s.columns)).children(
          dated("arrival", {
            label: "Arrival",
            caption: "Month, day, year.",
            locale: "en-US",
          }),
          dated("start", {
            label: "Start",
            caption: "After the arrival.",
            invalid: true,
            error: "Pick a day after the arrival.",
          }),
          h.div.attrs(stylex.attrs(s.column)).children(
            Field(h, {
              key: "booked",
              view: (field) =>
                DateField(h, {
                  props: {
                    value: DateTime.makeUnsafe("2026-11-10T00:00:00Z"),
                    locale: "en-GB",
                    readOnly: true,
                  },
                  onEmit: { Committed: () => undefined },
                  view: (dateField) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Booked on"),
                      DateFieldInput(h, dateField, { element: field.control(h.input) }),
                    ),
                }),
            }),
            Field(h, {
              key: "renews",
              props: { disabled: true },
              view: (field) =>
                DateField(h, {
                  props: {
                    value: DateTime.makeUnsafe("2027-11-10T00:00:00Z"),
                    locale: "en-GB",
                    disabled: field.disabled,
                  },
                  onEmit: { Committed: () => undefined },
                  view: (dateField) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Renews on"),
                      DateFieldInput(h, dateField, { element: field.control(h.input) }),
                    ),
                }),
            }),
          ),
        ),
      ),
    );
  },
});
