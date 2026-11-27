// @effect/ui-kit's RangeCalendar, styled by the theme, with `restyle` and the arrows.
import { RangeCalendar as UiRangeCalendar } from "@effect/ui-kit/RangeCalendar";
import { RangeCalendarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { chosen, day, frame } from "./internal/calendar-look.ts";
import { next, previous } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";
import { color, radius } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A band through the days of the range: square, so the days of a week join. Forced colors drop
  // the fill, so there the band takes the system's selection colors, as its two ends do.
  inRange: {
    borderRadius: 0,
    backgroundColor: { default: color.subtle, "@media (forced-colors: active)": "Highlight" },
    color: { default: null, "@media (forced-colors: active)": "HighlightText" },
    transitionDuration: "0s",
  },
  // The band's two ends are round on the side that faces out of it: the start of the line for the
  // first day, which is the right in a right-to-left calendar. One value for the four corners, not
  // a longhand per corner, so a layer's `borderRadius` replaces it.
  rangeStart: {
    borderRadius: {
      default: `${radius.control} 0 0 ${radius.control}`,
      ":dir(rtl)": `0 ${radius.control} ${radius.control} 0`,
    },
  },
  rangeEnd: {
    borderRadius: {
      default: `0 ${radius.control} ${radius.control} 0`,
      ":dir(rtl)": `${radius.control} 0 0 ${radius.control}`,
    },
  },
  // A range of one day is both ends, and round all the way.
  single: { borderRadius: radius.control },
});

// The Calendar look, with a band from the first day of the range to the last and both in the
// accent. The range is the one that shows: the one being picked, from its first press on, and the
// value otherwise. While another range is picked, the days of the value, which `selected` names
// and @effect/ui-kit still announces as selected, keep the band without its ends.
const look = {
  ...frame,
  day: (state) => [
    day(state),
    (state.inRange || state.selected) && [styles.inRange, base.systemColors],
    state.rangeStart && [chosen.day, styles.rangeStart],
    state.rangeEnd && [chosen.day, styles.rangeEnd],
    state.rangeStart && state.rangeEnd && styles.single,
  ],
} satisfies RangeCalendarStyle.Styles;

// `RangeCalendar`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiRangeCalendar<Msg, RV, RF>>[0],
  options: Parameters<typeof UiRangeCalendar<Msg, RV, RF>>[1],
) => ReturnType<typeof UiRangeCalendar<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<RangeCalendarStyle.Styles>>(
  ...layers: RangeCalendarStyle.Layers<List, [typeof look]>
): Call => RangeCalendarStyle.styled(UiRangeCalendar, look, ...layers);

/**
 * @effect/ui-kit's `RangeCalendar`, styled by the theme as its `Calendar` is: call it in a view
 * as you would `RangeCalendar`. A band joins the days of the range, whose first and last day are
 * in the accent, and follows the pointer while a range is being picked, beside the band of the
 * range picked before.
 */
export const RangeCalendar = themed(restyle, {
  /** The arrow of `calendar.previous`, pointing back in the reading direction. Name the button. */
  previousIcon: previous,
  /** The arrow of `calendar.next`, pointing forward in the reading direction. Name the button. */
  nextIcon: next,
});
