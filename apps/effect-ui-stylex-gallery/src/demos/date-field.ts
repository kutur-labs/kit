import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { DateField } from "@kutur-kit/effect-ui-stylex-theme/date-field";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  column: { display: "grid", gap: space.md },
  row: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: space.xl },
  // A field under its label, as wide as a date needs: the input fills its container.
  field: { display: "grid", gap: space.xs, inlineSize: "10rem", fontSize: fontSize.md },
  status: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

const Stored = Schema.NullOr(Schema.DateTimeUtc);

const Trip = Schema.Literals(["back", "arrival"]);

const DateFieldDemoMessage = UiSchema.TaggedEnum({
  CommittedDate: { trip: Trip, date: Stored },
});

// The date in words, in UTC as the field stores it. The locale is named, so the server and the
// browser write the same text.
const inWords = (date: DateTime.Utc) =>
  DateTime.formatUtc(date, { locale: "en-GB", dateStyle: "long" });

const DateFieldDemo = Html.component({
  name: "DateFieldDemo",
  model: Schema.Struct({ back: Stored, arrival: Stored }),
  message: DateFieldDemoMessage,
}).make({
  init: () => ({ back: null, arrival: DateTime.makeUnsafe("2026-11-26T00:00:00Z") }),
  update: {
    CommittedDate: ($, { trip, date }) => $.evolve({ [trip]: date }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.column)).children(
          DateField(h, {
            key: "back",
            props: { value: model.back, locale: "en-GB", name: "back" },
            onEmit: {
              Committed: ({ date }) => DateFieldDemoMessage.CommittedDate({ trip: "back", date }),
            },
            // The locale's pattern is the placeholder, so the empty field says what to type.
            view: (dateField) =>
              h.label
                .class(sx(styles.field))
                .children(
                  "Return",
                  dateField.input(h.input).attr("placeholder", dateField.pattern),
                ),
          }),
          h.output
            .class(sx(styles.status))
            .children(model.back === null ? "No return date" : `Back on ${inWords(model.back)}`),
        ),
      ),
      example(
        h,
        {
          heading: "Another locale",
          caption:
            "The field writes and reads the date in the order of its locale, and takes YYYY-MM-DD in any.",
          code: 'DateField(h, { props: { value, locale: "en-US" }, onEmit, view })',
        },
        canvas(h, "locale").children(
          h.div.class(sx(styles.column)).children(
            DateField(h, {
              key: "arrival",
              props: { value: model.arrival, locale: "en-US" },
              onEmit: {
                Committed: ({ date }) =>
                  DateFieldDemoMessage.CommittedDate({ trip: "arrival", date }),
              },
              view: (dateField) =>
                h.label
                  .class(sx(styles.field))
                  .children(
                    "Arrival",
                    dateField.input(h.input).attr("placeholder", dateField.pattern),
                  ),
            }),
            h.output
              .class(sx(styles.status))
              .children(
                model.arrival === null
                  ? "No arrival date"
                  : `Arriving on ${inWords(model.arrival)}`,
              ),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Read-only and disabled",
          caption:
            "A read-only field is a well that takes focus and commits nothing. A disabled one is dimmed and out of the tab order.",
          code: "DateField(h, { props: { value, readOnly: true }, view })",
        },
        canvas(h, "states").children(
          h.div.class(sx(styles.row)).children(
            DateField(h, {
              key: "booked",
              props: {
                value: DateTime.makeUnsafe("2026-11-10T00:00:00Z"),
                locale: "en-GB",
                readOnly: true,
              },
              view: (dateField) =>
                h.label.class(sx(styles.field)).children("Booked on", dateField.input(h.input)),
            }),
            DateField(h, {
              key: "renewal",
              props: {
                value: DateTime.makeUnsafe("2027-03-01T00:00:00Z"),
                locale: "en-GB",
                disabled: true,
              },
              view: (dateField) =>
                h.label.class(sx(styles.field)).children("Renews on", dateField.input(h.input)),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A text field for a date, typed in the order of its locale.",
  page: (h) => DateFieldDemo(h, {}),
};
