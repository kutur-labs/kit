// The Calendar look, apart from src/calendar.ts because Calendar, RangeCalendar and DatePicker's
// popup all draw it: the styles of the parts they share, and a day's look for the state the
// three give it.
import type { CalendarStyle } from "@kutur-kit/effect-ui-stylex";

import * as stylex from "@stylexjs/stylex";

import { color, fontSize, fontWeight, lineHeight, radius, size, space } from "../tokens.stylex.ts";
import { base } from "./base.ts";

const styles = stylex.create({
  // The heading between the two arrows, over the grid, wherever the view draws the four inside
  // the root. As wide as seven days, so the calendar keeps its width from month to month.
  root: {
    display: "grid",
    gridTemplateAreas: '"previous heading next" "grid grid grid"',
    gridTemplateColumns: "auto 1fr auto",
    alignItems: "center",
    rowGap: space.sm,
    inlineSize: `calc(7 * ${size.control})`,
    color: color.text,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // Usually an <h2>, whose margin and size the browser sets. One line, so the arrows stay put as
  // the month's name changes length.
  heading: {
    gridArea: "heading",
    margin: 0,
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.md,
    textAlign: "center",
    whiteSpace: "nowrap",
  },
  previous: { gridArea: "previous" },
  next: { gridArea: "next" },
  // Seven columns of one width, whatever the days hold.
  grid: {
    gridArea: "grid",
    inlineSize: "100%",
    borderCollapse: "collapse",
    borderSpacing: 0,
    tableLayout: "fixed",
  },
  weekday: {
    padding: 0,
    paddingBlockEnd: space.xs,
    color: color.muted,
    fontSize: fontSize.xs,
    fontWeight: "normal",
    lineHeight: lineHeight.xs,
    textAlign: "center",
  },
  cell: { padding: 0 },
  // Fills its cell. Positioned for base.hitArea, which fills in the corners its radius takes from
  // the pointer.
  day: {
    position: "relative",
    display: "block",
    inlineSize: "100%",
    minBlockSize: size.control,
    padding: 0,
    borderStyle: "none",
    borderRadius: radius.control,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, "@media (hover: hover)": color.subtle },
    },
    color: color.text,
    fontFamily: "inherit",
    fontSize: fontSize.md,
    fontVariantNumeric: "tabular-nums",
    lineHeight: lineHeight.md,
    cursor: "pointer",
    transitionProperty: "background-color",
  },
  // The fill marks today; the weight tells it apart from a hovered day. A day filled at rest takes
  // no fill transition, which a scheme switch would run.
  today: { backgroundColor: color.subtle, fontWeight: fontWeight.medium, transitionDuration: "0s" },
  outsideMonth: { color: color.muted },
  // A day the app rules out keeps its focus, so the keyboard can cross it, and takes no press.
  // Struck through, so it differs from a day of another month, which is muted too.
  unavailable: { color: color.muted, textDecorationLine: "line-through", cursor: "not-allowed" },
  // Forced colors flatten the dimming, so there a disabled day is struck through to differ from
  // another month's day. Elsewhere a row of struck-through days reads as an alarm.
  disabled: {
    textDecorationLine: { default: null, "@media (forced-colors: active)": "line-through" },
  },
});

/** A day filled with the accent: Calendar's selected day, and the two ends of a range. */
export const chosen = stylex.create({
  day: { backgroundColor: color.accent, color: color.onAccent, transitionDuration: "0s" },
});

/**
 * What the parts around the days read of their state. Named here: left to inference, a state
 * function gets the type the core declares these parts with, in a module of its own, and named
 * as `CalendarStyle.State` it needs that import in each module that spreads `frame`. This
 * package's declarations can name neither.
 */
export type Disabled = Readonly<{ disabled: boolean }>;

// Square, quiet and holding one mark, with base.hitArea for the corners its radius rounds off.
const step = (state: Disabled) => [
  base.button,
  base.iconButton,
  base.quietButton,
  base.focusRing,
  base.hitArea,
  state.disabled && base.disabledButton,
];

/**
 * A day by the state Calendar, RangeCalendar and DatePicker all give it. What marks the days the
 * calendar holds as chosen comes after it: `selected` for a Calendar, the range for a
 * RangeCalendar.
 */
export const day = (
  state: Pick<CalendarStyle.DayState, "today" | "outsideMonth" | "unavailable" | "disabled">,
) => [
  base.hitArea,
  styles.day,
  base.highlight,
  base.focusRing,
  state.today && styles.today,
  state.outsideMonth && styles.outsideMonth,
  state.unavailable && styles.unavailable,
  state.disabled && [base.disabledButton, styles.disabled],
];

/** The parts around the days, which the three components draw alike. */
export const frame = {
  root: (state: Disabled) => [styles.root, state.disabled && base.disabled],
  heading: styles.heading,
  previous: (state: Disabled) => [step(state), styles.previous],
  next: (state: Disabled) => [step(state), styles.next],
  grid: styles.grid,
  weekday: styles.weekday,
  cell: styles.cell,
} satisfies CalendarStyle.Styles;

/**
 * Quiet arrows and the month over a grid of size.control days, today filled and the selected day
 * in the accent.
 */
export const look = {
  ...frame,
  day: (state) => [day(state), state.selected && [chosen.day, base.systemColors]],
} satisfies CalendarStyle.Styles;
