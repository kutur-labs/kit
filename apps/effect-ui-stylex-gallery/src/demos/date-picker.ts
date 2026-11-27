import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { DatePicker } from "@kutur-kit/effect-ui-stylex-theme/date-picker";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";
import { long, month, today } from "./calendar.ts";

const styles = stylex.create({
  demo: { display: "grid", gap: space.md, inlineSize: "100%", maxInlineSize: "14rem" },
  // The labelled input with its button beside it, on the input's line.
  picker: { display: "flex", alignItems: "flex-end", gap: space.xs },
  // A label over its input, which takes the room the button leaves.
  field: {
    display: "grid",
    flexGrow: 1,
    gap: space.xs,
    color: color.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.sm,
  },
  status: { margin: 0, color: color.muted, fontSize: fontSize.md },
});

const Stored = Schema.NullOr(Schema.DateTimeUtc);

const DatePickerDemoMessage = UiSchema.TaggedEnum({
  PickedDate: { date: Stored },
  RequestedOpen: {},
  RequestedClose: {},
  RequestedMonth: { month: Schema.DateTimeUtc },
});

const november = DateTime.makeUnsafe("2026-11-01T00:00:00Z");

const DatePickerDemo = Html.component({
  name: "DatePickerDemo",
  model: Schema.Struct({ date: Stored, month: Schema.DateTimeUtc, open: Schema.Boolean }),
  message: DatePickerDemoMessage,
}).make({
  init: () => ({ date: null, month: november, open: false }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.demo)).children(
          DatePicker(h, {
            key: "due",
            props: {
              value: model.date,
              open: model.open,
              month: model.month,
              today,
              // Nothing is due in the past.
              min: today,
              locale: "en-GB",
              sideOffset: 4,
              // On a phone the calendar is taller than the room above the input or below it,
              // where @effect/ui-kit would let it reach off the page: it slides over the input
              // instead.
              collisionAvoidance: { side: "shift", fallbackAxisSide: "none" },
            },
            onEmit: {
              Picked: ({ date }) => DatePickerDemoMessage.PickedDate({ date }),
              RequestedOpen: () => DatePickerDemoMessage.RequestedOpen(),
              RequestedClose: () => DatePickerDemoMessage.RequestedClose(),
              RequestedMonth: ({ month }) => DatePickerDemoMessage.RequestedMonth({ month }),
            },
            view: (picker) =>
              h.div
                .class(sx(styles.picker))
                .children(
                  h.label
                    .class(sx(styles.field))
                    .children(
                      "Due date",
                      picker.input(h.input).attr("placeholder", picker.pattern),
                    ),
                  picker
                    .trigger(h.button.attr("aria-label", "Choose the due date"))
                    .children(DatePicker.triggerIcon(h)),
                  picker
                    .positioner(h.div)
                    .children(
                      picker.popup(h.div.attr("aria-label", "Due date")).children(month(h, picker)),
                    ),
                ),
          }),
          h.p
            .class(sx(styles.status))
            .children(model.date === null ? "No due date." : `Due ${long(model.date)}.`),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "A disabled picker dims its input and its button, and neither takes a press.",
          code: "DatePicker(h, { props: { disabled: true, … }, onEmit, view })",
        },
        canvas(h, "disabled").children(
          h.div.class(sx(styles.demo)).children(
            DatePicker(h, {
              key: "shipped",
              props: {
                value: DateTime.makeUnsafe("2026-11-02T00:00:00Z"),
                open: false,
                month: november,
                today,
                locale: "en-GB",
                disabled: true,
              },
              onEmit: {
                Picked: () => undefined,
                RequestedOpen: () => undefined,
                RequestedClose: () => undefined,
                RequestedMonth: () => undefined,
              },
              view: (picker) =>
                h.div
                  .class(sx(styles.picker))
                  .children(
                    h.label.class(sx(styles.field)).children("Shipped", picker.input(h.input)),
                    picker
                      .trigger(h.button.attr("aria-label", "Choose the shipping date"))
                      .children(DatePicker.triggerIcon(h)),
                    picker
                      .positioner(h.div)
                      .children(
                        picker
                          .popup(h.div.attr("aria-label", "Shipped"))
                          .children(month(h, picker)),
                      ),
                  ),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A date typed into a field, or picked from a calendar its button opens.",
  page: (h) => DatePickerDemo(h, {}),
};
