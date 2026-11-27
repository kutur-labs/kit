// @effect/ui-kit's DatePicker, styled by the theme, with `restyle`, the arrows and the trigger's
// icon.
import { DatePicker as UiDatePicker } from "@effect/ui-kit/DatePicker";
import { DatePickerStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { look as calendar } from "./internal/calendar-look.ts";
import { input } from "./internal/date-look.ts";
import { calendar as calendarIcon, next, previous } from "./internal/marks.ts";
import { popup } from "./internal/popup.ts";
import { themed } from "./internal/themed.ts";
import { space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A list's padding, which radius.panel adds to the controls' radius: the popup's corners share
  // a centre with the corner buttons'. Under a finger, seven 44px days make the calendar 308px,
  // so inline the popup keeps 1px, which holds the corner days' hit areas inside it: with forced
  // colors' edge it is 312px, which a 320px screen (WCAG 1.4.10) holds.
  popup: { padding: space.xs, paddingInline: { default: null, "@media (pointer: coarse)": 1 } },
});

// A text field with a square button beside it, and a raised popup that holds Calendar's look.
// @effect/ui-kit gives a date picker no transition status, so the popup plays an animation as it
// shows, and fades out while the positioner, the popover around it, stays shown.
const look = {
  input,
  // The hit area squares off the rounded corners, which would otherwise miss a finger.
  trigger: (state) => [
    base.button,
    base.iconButton,
    base.hitArea,
    base.focusRing,
    state.disabled && base.disabledButton,
  ],
  positioner: popup.kept,
  popup: (state) => [
    base.panel,
    base.transition,
    styles.popup,
    popup.appears,
    !state.open && popup.gone,
  ],
  calendar,
} satisfies DatePickerStyle.Styles;

// `DatePicker`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiDatePicker<Msg, RV, RF>>[0],
  options: Parameters<typeof UiDatePicker<Msg, RV, RF>>[1],
) => ReturnType<typeof UiDatePicker<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<DatePickerStyle.Styles>>(
  ...layers: DatePickerStyle.Layers<List, [typeof look]>
): Call => DatePickerStyle.styled(UiDatePicker, look, ...layers);

/**
 * @effect/ui-kit's `DatePicker`, styled by the theme: call it in a view as you would
 * `DatePicker`. The input is a text field, the trigger a square button for `triggerIcon`, and the
 * popup holds the themed `Calendar`'s look, which a layer changes under `calendar`. Lay out the
 * input and the trigger yourself, such as in a row.
 */
export const DatePicker = themed(restyle, {
  /** A calendar for the `trigger` button, which needs an `aria-label` of yours. */
  triggerIcon: calendarIcon,
  /** The arrow of `picker.previous`, pointing back in the reading direction. Name the button. */
  previousIcon: previous,
  /** The arrow of `picker.next`, pointing forward in the reading direction. Name the button. */
  nextIcon: next,
});
