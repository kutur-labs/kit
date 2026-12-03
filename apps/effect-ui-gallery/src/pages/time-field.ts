// The TimeField page: a time typed into a field like every other, in a Field with its label and
// caption, in a locale that counts twelve hours, and in its states.

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { ClockIcon } from "@kutur-kit/effect-ui-stylex/icons";
import { text } from "@kutur-kit/effect-ui-stylex/looks";
import { TimeField, TimeFieldInput, TimeOfDay } from "@kutur-kit/effect-ui-stylex/time-field";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const Which = Schema.Literals(["start", "pickup", "close"]);

type Which = typeof Which.Type;

const TimeFieldPageMessage = UiSchema.TaggedEnum({
  Committed: { field: Which, time: Schema.NullOr(TimeOfDay) },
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

const Times = Schema.Struct({
  start: Schema.NullOr(TimeOfDay),
  pickup: Schema.NullOr(TimeOfDay),
  close: Schema.NullOr(TimeOfDay),
});

/** TimeField's page. */
export const TimeFieldPage = Html.component({
  name: "TimeFieldPage",
  model: Times,
  message: TimeFieldPageMessage,
}).make({
  init: () => ({ start: null, pickup: TimeOfDay.make("16:15"), close: TimeOfDay.make("23:30") }),

  update: {
    Committed: ($, { field, time }) => $.evolve({ [field]: () => time }),
  },

  view: (h, model) => {
    // A time field in a Field, with its label, its caption and the error a check gives it.
    const timed = (
      which: Which,
      options: Readonly<{
        label: string;
        caption: string;
        locale?: string;
        invalid?: boolean;
        error?: string;
      }>,
    ) =>
      Field(h, {
        key: which,
        props: { invalid: options.invalid, described: true },
        view: (field) =>
          TimeField(h, {
            props: {
              value: model[which],
              locale: options.locale ?? "en-GB",
              disabled: field.disabled,
            },
            onEmit: {
              Committed: ({ time }) => TimeFieldPageMessage.Committed({ field: which, time }),
            },
            view: (timeField) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children(options.label),
                TimeFieldInput(h, timeField, {
                  element: field.control(h.input),
                  invalid: field.invalid,
                  leading: ClockIcon(h),
                }),
                FieldDescription(h, field).children(options.caption),
                options.error === undefined
                  ? undefined
                  : FieldError(h, field)?.children(options.error),
              ),
          }),
      });

    // A field the reader cannot change: read-only, which keeps the focus, or disabled.
    const fixed = (key: string, label: string, state: "readOnly" | "disabled") =>
      Field(h, {
        key,
        props: { disabled: state === "disabled" },
        view: (field) =>
          TimeField(h, {
            props: {
              value: TimeOfDay.make("09:00"),
              locale: "en-GB",
              readOnly: state === "readOnly",
              disabled: field.disabled,
            },
            onEmit: { Committed: () => undefined },
            view: (timeField) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children(label),
                TimeFieldInput(h, timeField, { element: field.control(h.input) }),
              ),
          }),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/time-field",
        title: "TimeField",
        lead: "effect/ui/kit's TimeField, drawn as Input is: a time of day typed into a field, read in the locale's 12 or 24 hours and committed on Enter or as focus leaves.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "In a Field",
          caption:
            "The placeholder is the locale's pattern. A time that does not exist goes back to the one the field holds as focus leaves. 24-hour times are read in every locale.",
          code: "TimeField(h, { props: { value, locale }, onEmit, view: (timeField) => TimeFieldInput(h, timeField, { element: field.control(h.input), leading: ClockIcon(h) }) })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            timed("start", { label: "Starts at", caption: "When the call begins." }),
            h.output
              .attrs(stylex.attrs(text.muted))
              .children(model.start === null ? "No start time." : `Starts at ${model.start}.`),
          ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "Locales and states",
          caption:
            "A locale that counts twelve hours writes the half of the day after the time. Invalid takes the danger edge and ring; read-only keeps the focus; disabled dims the field.",
          code: 'TimeField(h, { props: { value, locale: "en-US", readOnly: true }, … })',
        },
        h.div.attrs(stylex.attrs(s.columns)).children(
          timed("pickup", { label: "Pickup", caption: "Hours and minutes.", locale: "en-US" }),
          timed("close", {
            label: "Closes at",
            caption: "Before midnight.",
            invalid: true,
            error: "Pick a time within opening hours.",
          }),
          h.div
            .attrs(stylex.attrs(s.column))
            .children(
              fixed("opened", "Opened at", "readOnly"),
              fixed("break", "Break at", "disabled"),
            ),
        ),
      ),
    );
  },
});
