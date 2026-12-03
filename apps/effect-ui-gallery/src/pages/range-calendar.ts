// The RangeCalendar page: a stay picked with two presses, drawn as a band from its first night to
// its last, and a calendar that only shows one.

import type { DateTime } from "effect";

import { text } from "@kutur-kit/effect-ui-stylex/looks";
import { RangeCalendar, RangeCalendarContent } from "@kutur-kit/effect-ui-stylex/range-calendar";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { day, long, nights, november, today } from "../dates.ts";
import { pageHeader, section, stack } from "../kit.ts";

const Which = Schema.Literals(["stay", "booked"]);

type Which = typeof Which.Type;

const Range = Schema.NullOr(Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc }));

type Range = typeof Range.Type;

const Held = Schema.Struct({ range: Range, month: Schema.DateTimeUtc });

type Held = typeof Held.Type;

const RangeCalendarPageMessage = UiSchema.TaggedEnum({
  Picked: { calendar: Which, start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  Turned: { calendar: Which, month: Schema.DateTimeUtc },
});

const s = stylex.create({
  column: { display: "grid", gap: space.x3, justifyItems: "center" },
});

// A stay in words: its nights and its two dates.
const said = (range: Range) => {
  if (range === null) return "No dates picked.";

  const count = nights(range.start, range.end);

  return count === 0
    ? `A day visit on ${long(range.start)}.`
    : `${count} night${count === 1 ? "" : "s"}, ${long(range.start)} to ${long(range.end)}.`;
};

/** RangeCalendar's page. */
export const RangeCalendarPage = Html.component({
  name: "RangeCalendarPage",
  model: Schema.Struct({ stay: Held, booked: Held }),
  message: RangeCalendarPageMessage,
}).make({
  init: () => ({
    stay: { range: { start: day("2026-11-10"), end: day("2026-11-18") }, month: november },
    booked: { range: { start: day("2026-11-27"), end: day("2026-11-29") }, month: november },
  }),

  update: {
    Picked: ($, { calendar, start, end }) =>
      $.evolve({ [calendar]: (held: Held) => ({ ...held, range: { start, end } }) }),
    Turned: ($, { calendar, month }) =>
      $.evolve({ [calendar]: (held: Held) => ({ ...held, month }) }),
  },

  view: (h, model) => {
    const calendar = (which: Which, props: Readonly<{ min?: DateTime.Utc; readOnly?: boolean }>) =>
      h.div.attrs(stylex.attrs(s.column)).children(
        RangeCalendar(h, {
          key: which,
          props: {
            value: model[which].range,
            month: model[which].month,
            today,
            locale: "en-GB",
            ...props,
          },
          onEmit: {
            Picked: ({ start, end }) =>
              RangeCalendarPageMessage.Picked({ calendar: which, start, end }),
            RequestedMonth: ({ month }) =>
              RangeCalendarPageMessage.Turned({ calendar: which, month }),
          },
          view: (range) => RangeCalendarContent(h, range),
        }),
        h.output.attrs(stylex.attrs(text.muted)).children(said(model[which].range)),
      );

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/range-calendar",
        title: "RangeCalendar",
        lead: "effect/ui/kit's RangeCalendar, drawn as Calendar is, with a band from the range's first day to its last.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Pick a stay",
          caption:
            "Press a first day, then a last: the band follows the pointer and the arrow keys in between. Its ends are filled in the accent and round only on the side that faces out.",
          code: "RangeCalendar(h, { props: { value, month, today, min }, onEmit, view: (range) => RangeCalendarContent(h, range) })",
        },
        calendar("stay", { min: today }),
      ),

      section(
        h,
        {
          id: "read-only",
          heading: "Read-only",
          caption: "A read-only calendar shows its range and turns its months, and picks nothing.",
          code: "RangeCalendar(h, { props: { value, readOnly: true, … }, onEmit, view })",
        },
        calendar("booked", { readOnly: true }),
      ),
    );
  },
});
