// A page with the theme's DateField and DatePicker, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { DateField } from "@kutur-kit/effect-ui-stylex-theme/date-field";
import { DatePicker } from "@kutur-kit/effect-ui-stylex-theme/date-picker";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

const styles = stylex.create({
  page: {
    display: "grid",
    gap: space.lg,
    minBlockSize: "28rem",
    alignContent: "start",
    padding: space.lg,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // A field under its label, as wide as a date needs.
  field: { display: "grid", gap: space.xs, maxInlineSize: "14rem" },
  // The labelled input with its button beside it, on the input's line.
  picker: { display: "flex", alignItems: "flex-end", gap: space.xs, maxInlineSize: "14rem" },
  grows: { flexGrow: 1 },
});

const Stored = Schema.NullOr(Schema.DateTimeUtc);

const TripMessage = UiSchema.TaggedEnum({
  CommittedReturn: { date: Stored },
  PickedDeparture: { date: Stored },
  RequestedOpen: {},
  RequestedClose: {},
  RequestedMonth: { month: Schema.DateTimeUtc },
});

export const Trip = Html.component({
  name: "Trip",
  props: Schema.Struct({ locked: Schema.Boolean, disabled: Schema.Boolean }),
  model: Schema.Struct({
    departure: Stored,
    back: Stored,
    month: Schema.DateTimeUtc,
    open: Schema.Boolean,
  }),
  message: TripMessage,
}).make({
  init: () => ({
    departure: null,
    back: null,
    month: DateTime.makeUnsafe("2026-11-01T00:00:00Z"),
    open: false,
  }),
  update: {
    CommittedReturn: ($, { date }) => $.evolve({ back: date }),
    PickedDeparture: ($, { date }) => $.evolve({ departure: date }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    h.main.class(sx(styles.page)).children(
      DatePicker(h, {
        props: {
          value: model.departure,
          open: model.open,
          month: model.month,
          today: DateTime.makeUnsafe("2026-11-26T00:00:00Z"),
          locale: "en-GB",
          sideOffset: 4,
          disabled: h.props.disabled,
        },
        onEmit: {
          Picked: ({ date }) => TripMessage.PickedDeparture({ date }),
          RequestedOpen: () => TripMessage.RequestedOpen(),
          RequestedClose: () => TripMessage.RequestedClose(),
          RequestedMonth: ({ month }) => TripMessage.RequestedMonth({ month }),
        },
        view: (picker) =>
          h.div
            .class(sx(styles.picker))
            .children(
              h.label
                .class(sx(styles.field, styles.grows))
                .children("Departure", picker.input(h.input).attr("placeholder", picker.pattern)),
              picker
                .trigger(h.button.attr("aria-label", "Choose the departure date"))
                .children(DatePicker.triggerIcon(h)),
              picker
                .positioner(h.div)
                .children(
                  picker
                    .popup(h.div.attr("aria-label", "Departure"))
                    .children(
                      picker
                        .root(h.div)
                        .children(
                          picker.heading(h.h2).children(picker.title),
                          picker
                            .previous(h.button.attr("aria-label", "Previous month"))
                            .children(DatePicker.previousIcon(h)),
                          picker
                            .next(h.button.attr("aria-label", "Next month"))
                            .children(DatePicker.nextIcon(h)),
                          picker
                            .grid(h.table)
                            .children(
                              h.thead(
                                h.tr(
                                  picker.weekdays.map((weekday, index) =>
                                    picker
                                      .weekday({ element: h.th, index })
                                      .children(weekday.short),
                                  ),
                                ),
                              ),
                              h.tbody(
                                picker.weeks.map((week) =>
                                  h.tr(
                                    week.map((date) =>
                                      picker
                                        .cell({ element: h.td, date })
                                        .children(
                                          picker
                                            .day({ element: h.button, date })
                                            .children(String(DateTime.getPartUtc(date, "day"))),
                                        ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ),
                    ),
                ),
            ),
      }),
      DateField(h, {
        props: { value: model.back, readOnly: h.props.locked, disabled: h.props.disabled },
        onEmit: { Committed: ({ date }) => TripMessage.CommittedReturn({ date }) },
        view: (dateField) =>
          h.label
            .class(sx(styles.field))
            .children("Return", dateField.input(h.input).attr("placeholder", dateField.pattern)),
      }),
    ),
});
