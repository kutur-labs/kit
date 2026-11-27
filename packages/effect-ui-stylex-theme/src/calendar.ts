// @effect/ui-kit's Calendar, styled by the theme, with `restyle` and the arrows.
import { Calendar as UiCalendar } from "@effect/ui-kit/Calendar";
import { CalendarStyle } from "@kutur-kit/effect-ui-stylex";

import { look } from "./internal/calendar-look.ts";
import { next, previous } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";

// The look is in internal/calendar-look.ts, which RangeCalendar and DatePicker draw from too.

// `Calendar`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiCalendar<Msg, RV, RF>>[0],
  options: Parameters<typeof UiCalendar<Msg, RV, RF>>[1],
) => ReturnType<typeof UiCalendar<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<CalendarStyle.Styles>>(
  ...layers: CalendarStyle.Layers<List, [typeof look]>
): Call => CalendarStyle.styled(UiCalendar, look, ...layers);

/**
 * @effect/ui-kit's `Calendar`, styled by the theme: call it in a view as you would `Calendar`,
 * and keep `Calendar` from `@effect/ui-kit` for what names the component. Draw the heading, the
 * two arrows and the grid as children of the root, which lays them out: the month between the
 * arrows, over a grid seven `size.control` days wide.
 */
export const Calendar = themed(restyle, {
  /** The arrow of `calendar.previous`, pointing back in the reading direction. Name the button. */
  previousIcon: previous,
  /** The arrow of `calendar.next`, pointing forward in the reading direction. Name the button. */
  nextIcon: next,
});
