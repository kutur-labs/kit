// The compile-time guarantees of Avatar, Meter, Progress and the date components, as in
// guarantees.ts: each `@ts-expect-error` fails the typecheck if its line starts compiling, and
// the `ok` lines beside them are the same call written correctly.
import type * as Component from "effect/ui/Component";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { AvatarRoot, type Avatar } from "../../src/components/avatar.ts";
import { CalendarContent, CalendarDay, type Calendar } from "../../src/components/calendar.ts";
import { DateFieldInput, type DateField } from "../../src/components/date-field.ts";
import {
  DatePickerContent,
  DatePickerPositioner,
  type DatePicker,
} from "../../src/components/date-picker.ts";
import { MeterContent, MeterIndicator, type Meter } from "../../src/components/meter.ts";
import { ProgressIndicator, type Progress } from "../../src/components/progress.ts";
import {
  RangeCalendarContent,
  RangeCalendarDay,
  type RangeCalendar,
} from "../../src/components/range-calendar.ts";

declare const h: Html.H<never>;

declare const avatar: Component.Headless.Parts<typeof Avatar>;

declare const meter: Component.Headless.Parts<typeof Meter>;

declare const progress: Component.Headless.Parts<typeof Progress>;

declare const calendar: Component.Headless.Parts<typeof Calendar>;

declare const range: Component.Headless.Parts<typeof RangeCalendar>;

declare const dateField: Component.Headless.Parts<typeof DateField>;

declare const picker: Component.Headless.Parts<typeof DatePicker>;

declare const date: Parameters<typeof CalendarDay>[2]["date"];

const s = stylex.create({
  wide: { inlineSize: "100%" },
  tint: { backgroundColor: "pink" },
  round: { borderRadius: 0 },
  pinned: { top: 0 },
  clipped: { overflow: "visible" },
  glowing: { boxShadow: "0 0 8px red" },
});

// 1. Tones and sizes are closed unions.

// @ts-expect-error -- no tone has this name
export const e1 = MeterContent(h, meter, { tone: "warning" });

// @ts-expect-error -- no size has this name
export const e2 = AvatarRoot(h, avatar, { size: "xl" });

export const ok2 = AvatarRoot(h, avatar, { size: "lg", stacked: true });

// 2. An indicator's width is effect/ui/kit's, written inline: a style cannot set it.

// @ts-expect-error -- the indicator's width is the value's share of the range
export const e3 = MeterIndicator(h, meter, { style: s.wide });

// @ts-expect-error -- as above, while the value is known
export const e4 = ProgressIndicator(h, progress, { style: s.wide });

export const ok4 = ProgressIndicator(h, progress, { style: s.tint });

// 3. A range day's corners are the band's, and a day's shadow is its focus ring.

// @ts-expect-error -- the band rounds the range's ends alone
export const e5 = RangeCalendarDay(h, range.months[0], { date }, { style: s.round });

// @ts-expect-error -- the shadow holds the ring
export const e6 = CalendarDay(h, calendar.months[0], { date }, { style: s.glowing });

export const ok6 = CalendarDay(h, calendar.months[0], { date }, { style: s.tint });

// 4. The avatar clips its picture to the circle, and the positioner's place is written inline.

// @ts-expect-error -- the circle clips
export const e7 = AvatarRoot(h, avatar, { style: s.clipped });

// @ts-expect-error -- the popover's place is effect/ui/kit's
export const e8 = DatePickerPositioner(h, picker, { style: s.pinned });

// 5. Each drawn element takes the parts of a component that has them.

// @ts-expect-error -- a Meter has no days
export const e9 = CalendarContent(h, meter);

// @ts-expect-error -- a date field has no calendar
export const e10 = DatePickerContent(h, dateField, { label: "Due" });

// @ts-expect-error -- a popup needs a name
export const e11 = DatePickerContent(h, picker, {});

export const ok11 = DatePickerContent(h, picker, { label: "Due" });

// A range calendar and a date picker draw a calendar's months, from the parts they share.
export const ok12 = [
  CalendarContent(h, picker),
  RangeCalendarContent(h, range),
  DateFieldInput(h, dateField),
];
