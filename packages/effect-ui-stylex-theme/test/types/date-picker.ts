// The theme's DatePicker as an app uses it, beside a Calendar with the same layer.
import type { Same } from "./same.ts";
import type { DatePicker as UiDatePicker } from "@effect/ui-kit";
import type { CalendarStyle } from "@kutur-kit/effect-ui-stylex";

import { Calendar } from "@kutur-kit/effect-ui-stylex-theme/calendar";
import { DatePicker } from "@kutur-kit/effect-ui-stylex-theme/date-picker";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  round: { borderRadius: 9999 },
  above: { marginBlockEnd: 4 },
  bold: { fontWeight: 700 },
});

// The themed function takes what `DatePicker` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof DatePicker<"Picked" | "Opened">>,
  Parameters<typeof UiDatePicker<"Picked" | "Opened">>
> = true;

// One layer for a calendar on the page and for the one in the picker, under its `calendar`.
const month = {
  day: (state) => [styles.round, state.today && styles.bold],
} satisfies CalendarStyle.Styles;

export const restyledCalendar = Calendar.restyle(month);

export const restyled = DatePicker.restyle({
  trigger: (state) => state.popupOpen && styles.bold,
  popup: (state) => state.side === "top" && styles.above,
  calendar: month,
});
