// @effect/ui-kit's DateField, styled by the theme, with `restyle`.
import { DateField as UiDateField } from "@effect/ui-kit/DateField";
import { DateFieldStyle } from "@kutur-kit/effect-ui-stylex";

import { input } from "./internal/date-look.ts";
import { themed } from "./internal/themed.ts";

// The input's look is in internal/date-look.ts, which DatePicker draws from too.
const look = { input } satisfies DateFieldStyle.Styles;

// `DateField`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiDateField<Msg, RV, RF>>[0],
  options: Parameters<typeof UiDateField<Msg, RV, RF>>[1],
) => ReturnType<typeof UiDateField<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<DateFieldStyle.Styles>>(
  ...layers: DateFieldStyle.Layers<List, [typeof look]>
): Call => DateFieldStyle.styled(UiDateField, look, ...layers);

/**
 * @effect/ui-kit's `DateField`, styled by the theme: call it in a view as you would `DateField`.
 * The input is a text field like the theme's others: it fills its container, so size what holds
 * it, and name it with a `<label>`.
 */
export const DateField = themed(restyle, {});
