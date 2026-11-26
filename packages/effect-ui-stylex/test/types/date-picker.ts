// A DatePicker beside a Calendar with the same look, as an app writes them: compiles only while
// `DatePickerStyle.styled` keeps `DatePicker`'s call shape and each part's own, and its
// `calendar` group takes the styles object of a `CalendarStyle.styled`.
import { UiSchema } from "@effect/ui";
import { Calendar, DatePicker } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { CalendarStyle, DatePickerStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

const styles = stylex.create({
  input: { paddingInline: 8 },
  dimmed: { opacity: 0.5 },
  trigger: { paddingInline: 8 },
  open: { fontWeight: 700 },
  positioner: { zIndex: 10 },
  popup: {
    padding: 16,
    maxBlockSize: "var(--available-height)",
    transformOrigin: "var(--transform-origin)",
  },
  above: { marginBlockEnd: 4 },
  day: { inlineSize: 32, blockSize: 32 },
  selected: { backgroundColor: "blue", color: "white" },
  today: { fontWeight: 700 },
});

// One look for a calendar on the page and for the one inside the picker.
const month = {
  day: (state) => [styles.day, state.selected && styles.selected, state.today && styles.today],
} satisfies CalendarStyle.Styles;

export const Month = CalendarStyle.styled(Calendar, month);

const look = {
  input: (state) => [styles.input, state.disabled && styles.dimmed],
  trigger: (state) => [styles.trigger, state.popupOpen && styles.open],
  positioner: styles.positioner,
  popup: (state) => [styles.popup, state.side === "top" && styles.above],
  calendar: month,
} satisfies DatePickerStyle.Styles;

const Departure = DatePickerStyle.styled(DatePicker, look);

// The functions of the `calendar` group take the state types this namespace exports too.
export const quiet = (state: DatePickerStyle.CalendarDayState) =>
  state.outsideMonth && styles.dimmed;

export const Quiet = DatePickerStyle.styled(DatePicker, look, { calendar: { day: quiet } });

// Four cases, so a wrapper that inferred Msg from one handler would reject the others' `h`.
const TripMessage = UiSchema.TaggedEnum({
  PickedDate: { date: Schema.NullOr(Schema.DateTimeUtc) },
  RequestedOpen: {},
  RequestedClose: {},
  RequestedMonth: { month: Schema.DateTimeUtc },
});

export const Trip = Html.component({
  name: "Trip",
  model: Schema.Struct({
    date: Schema.NullOr(Schema.DateTimeUtc),
    month: Schema.DateTimeUtc,
    open: Schema.Boolean,
  }),
  message: TripMessage,
}).make({
  init: () => ({ date: null, month: DateTime.makeUnsafe("2026-11-01T00:00:00Z"), open: false }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    Departure(h, {
      props: {
        value: model.date,
        open: model.open,
        month: model.month,
        today: DateTime.makeUnsafe("2026-11-26T00:00:00Z"),
        sideOffset: 4,
      },
      onEmit: {
        Picked: ({ date }) => TripMessage.PickedDate({ date }),
        RequestedOpen: () => TripMessage.RequestedOpen(),
        RequestedClose: () => TripMessage.RequestedClose(),
        RequestedMonth: ({ month }) => TripMessage.RequestedMonth({ month }),
      },
      view: (picker) =>
        h.div(
          // A part's result still chains, and the plain values of the parts object stay.
          picker.input(h.input).attr("aria-label", "Departure").attr("placeholder", picker.pattern),
          picker.trigger(h.button).children("Choose date"),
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
                      picker.previous(h.button).children("Previous"),
                      picker.next(h.button).children("Next"),
                      picker
                        .grid(h.table)
                        .children(
                          h.thead(
                            h.tr(
                              picker.weekdays.map((weekday, index) =>
                                picker.weekday({ element: h.th, index }).children(weekday.short),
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
});
