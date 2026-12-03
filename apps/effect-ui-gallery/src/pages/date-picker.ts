// The DatePicker page: a date typed or picked from a calendar the trigger in the field's end cap
// opens, beside a select and a button of the same height.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from "@kutur-kit/effect-ui-stylex/date-picker";
import { field as look, sizes, text } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { day, isWeekend, long, november, today } from "../dates.ts";
import { pageHeader, section, stack } from "../kit.ts";

const Which = Schema.Literals(["due", "sm", "md", "lg", "shipped"]);

type Which = typeof Which.Type;

const Held = Schema.Struct({
  date: Schema.NullOr(Schema.DateTimeUtc),
  month: Schema.DateTimeUtc,
  open: Schema.Boolean,
});

type Held = typeof Held.Type;

const DatePickerPageMessage = UiSchema.TaggedEnum({
  Picked: { picker: Which, date: Schema.NullOr(Schema.DateTimeUtc) },
  Opened: { picker: Which },
  Closed: { picker: Which },
  Turned: { picker: Which, month: Schema.DateTimeUtc },
});

const s = stylex.create({
  column: { display: "grid", gap: space.x3, inlineSize: "100%", maxInlineSize: "18rem" },
  // A picker beside a button, the two one height.
  bar: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: space.x2,
    alignItems: "end",
    inlineSize: "100%",
    maxInlineSize: "24rem",
  },
  sizes: { display: "grid", gap: space.x4, inlineSize: "100%", maxInlineSize: "18rem" },
});

const held = (date: DateTime.Utc | null): Held => ({ date, month: november, open: false });

const names = { sm: "Small", md: "Medium", lg: "Large" } as const satisfies Record<Size, string>;

/** DatePicker's page. */
export const DatePickerPage = Html.component({
  name: "DatePickerPage",
  model: Schema.Struct({
    due: Held,
    sm: Held,
    md: Held,
    lg: Held,
    shipped: Held,
  }),
  message: DatePickerPageMessage,
}).make({
  init: () => ({
    due: held(null),
    sm: held(day("2026-11-12")),
    md: held(day("2026-11-12")),
    lg: held(day("2026-11-12")),
    shipped: held(day("2026-11-02")),
  }),

  update: {
    Picked: ($, { picker, date }) =>
      $.evolve({
        [picker]: (picked: Held) => ({
          ...picked,
          date,
          month: date === null ? picked.month : DateTime.startOf(date, "month"),
        }),
      }),
    Opened: ($, { picker }) =>
      $.evolve({ [picker]: (picked: Held) => ({ ...picked, open: true }) }),
    Closed: ($, { picker }) =>
      $.evolve({ [picker]: (picked: Held) => ({ ...picked, open: false }) }),
    Turned: ($, { picker, month }) =>
      $.evolve({ [picker]: (picked: Held) => ({ ...picked, month }) }),
  },

  view: (h, model) => {
    // A picker of the page's, labelled, its trigger in its input's end cap.
    const picker = (
      which: Which,
      options: Readonly<{
        label: string;
        size?: Size;
        min?: DateTime.Utc;
        disabled?: boolean;
        unavailable?: (date: DateTime.Utc) => boolean;
      }>,
    ) =>
      DatePicker(h, {
        key: which,
        props: {
          value: model[which].date,
          open: model[which].open,
          month: model[which].month,
          today,
          min: options.min,
          disabled: options.disabled,
          locale: "en-GB",
          sideOffset: 6,
        },
        onEmit: {
          Picked: ({ date }) => DatePickerPageMessage.Picked({ picker: which, date }),
          RequestedOpen: () => DatePickerPageMessage.Opened({ picker: which }),
          RequestedClose: () => DatePickerPageMessage.Closed({ picker: which }),
          RequestedMonth: ({ month }) => DatePickerPageMessage.Turned({ picker: which, month }),
        },
        view: (parts) =>
          h.div
            .attrs(stylex.attrs(look.root, options.size !== undefined && sizes[options.size]))
            .children(
              h.label
                .attrs({ for: `${which}-date`, ...stylex.attrs(look.label) })
                .children(options.label),
              DatePickerInput(h, parts, {
                trailing: DatePickerTrigger(h, parts, {
                  label: `Choose the ${options.label.toLowerCase()}`,
                }),
              }).attr("id", `${which}-date`),
              DatePickerContent(h, parts, {
                label: options.label,
                unavailable: options.unavailable,
              }),
            ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/date-picker",
        title: "DatePicker",
        lead: "effect/ui/kit's DatePicker, drawn: a date field whose end cap holds a button that opens Calendar in a raised popup.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Type or pick",
          caption:
            "The trigger fills the field's end cap, so its glyph is concentric with the corner. The popup's padding makes the days' corners concentric with its own. Weekends are closed and days before today disabled.",
          code: "DatePickerInput(h, picker, { trailing: DatePickerTrigger(h, picker, { label }) }), DatePickerContent(h, picker, { label, unavailable: isWeekend })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            h.div
              .attrs(stylex.attrs(s.bar))
              .children(
                picker("due", { label: "Due date", min: today, unavailable: isWeekend }),
                Button(h, { variant: "solid" }).children("Save"),
              ),
            h.p
              .attrs(stylex.attrs(text.muted))
              .children(model.due.date === null ? "No due date." : `Due ${long(model.due.date)}.`),
          ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption: "The field, its trigger and the calendar's days take the size around them.",
          code: "h.div.attrs(stylex.attrs(sizes.lg)).children(DatePickerInput(h, picker, { trailing }), DatePickerContent(h, picker, { label }))",
        },
        h.div
          .attrs(stylex.attrs(s.sizes))
          .children(
            (["sm", "md", "lg"] as const).map((size) =>
              picker(size, { label: `${names[size]} date`, size }),
            ),
          ),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption: "A disabled picker dims its field and its trigger, and opens nothing.",
          code: "DatePicker(h, { props: { disabled: true, … }, onEmit, view })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(picker("shipped", { label: "Shipped", disabled: true })),
      ),
    );
  },
});
