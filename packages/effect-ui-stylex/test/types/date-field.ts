// A DateField as an app writes it: compiles only while `DateFieldStyle.styled` keeps
// `DateField`'s call shape and its part's own.
import { UiSchema } from "@effect/ui";
import { DateField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { DateFieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  input: {
    minBlockSize: 44,
    paddingInline: 12,
    borderColor: { default: "gray", ":focus-visible": "royalblue" },
  },
  dimmed: { opacity: 0.5 },
  locked: { backgroundColor: "whitesmoke" },
});

const Day = DateFieldStyle.styled(DateField, {
  input: (state) => [
    styles.input,
    state.disabled && styles.dimmed,
    state.readOnly && styles.locked,
  ],
});

// Two cases, so a wrapper that inferred Msg from one onEmit alone would reject the other's `h`.
const TripMessage = UiSchema.TaggedEnum({
  CommittedStart: { date: Schema.NullOr(Schema.DateTimeUtc) },
  CommittedEnd: { date: Schema.NullOr(Schema.DateTimeUtc) },
});

const Stored = Schema.NullOr(Schema.DateTimeUtc);

export const Trip = Html.component({
  name: "Trip",
  model: Schema.Struct({ start: Stored, end: Stored }),
  message: TripMessage,
}).make({
  init: () => ({ start: null, end: null }),
  update: {
    CommittedStart: ($, { date }) => $.evolve({ start: date }),
    CommittedEnd: ($, { date }) => $.evolve({ end: date }),
  },
  view: (h, model) =>
    h.form(
      Day(h, {
        key: "start",
        props: { value: model.start, name: "start", required: true },
        onEmit: { Committed: ({ date }) => TripMessage.CommittedStart({ date }) },
        view: (dateField) =>
          h.label("From", dateField.input(h.input).attr("placeholder", dateField.pattern)),
      }),
      Day(h, {
        key: "end",
        props: { value: model.end, readOnly: model.start === null },
        onEmit: { Committed: ({ date }) => TripMessage.CommittedEnd({ date }) },
        // The result still chains, and the parts' plain values stay.
        view: (dateField) =>
          dateField
            .input(h.input.attr("aria-label", "To"))
            .class("end")
            .attr("title", dateField.inputValue),
      }),
    ),
});
