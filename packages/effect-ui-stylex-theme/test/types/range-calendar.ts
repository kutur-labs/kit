// The theme's RangeCalendar as an app uses it.
import type { Same } from "./same.ts";
import type { RangeCalendar as UiRangeCalendar } from "@effect/ui-kit";

import { RangeCalendar } from "@kutur-kit/effect-ui-stylex-theme/range-calendar";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ bold: { fontWeight: 700 }, round: { borderRadius: 9999 } });

// The themed function takes what `RangeCalendar` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof RangeCalendar<"Picked">>,
  Parameters<typeof UiRangeCalendar<"Picked">>
> = true;

// A layer with the state only a range's days have, over the theme's.
export const restyled = RangeCalendar.restyle({
  day: (state) => [
    state.inRange && styles.bold,
    (state.rangeStart || state.rangeEnd) && styles.round,
  ],
});
