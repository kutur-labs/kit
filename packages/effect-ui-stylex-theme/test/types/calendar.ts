// The theme's Calendar as an app uses it.
import type { Same } from "./same.ts";
import type { Calendar as UiCalendar } from "@effect/ui-kit";

import { Calendar } from "@kutur-kit/effect-ui-stylex-theme/calendar";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  round: { borderRadius: 9999 },
  ringed: { outlineStyle: "solid", outlineWidth: 1 },
});

// The themed function takes what `Calendar` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Calendar<"Picked">>,
  Parameters<typeof UiCalendar<"Picked">>
> = true;

// A layer with a day's state, over the theme's.
export const restyled = Calendar.restyle({
  day: (state) => [styles.round, state.today && !state.selected && styles.ringed],
});
