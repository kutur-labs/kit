// @effect/ui-kit's CheckboxGroup, styled by the theme, with `restyle`.
import { CheckboxGroup as UiCheckboxGroup } from "@effect/ui-kit/CheckboxGroup";
import { CheckboxGroupStyle } from "@kutur-kit/effect-ui-stylex";

import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";

// A column of checkboxes with their labels, as far apart as their targets need. A disabled group
// dims nothing itself: each checkbox inside reads the group and dims its own box.
const look = { root: field.choices } satisfies CheckboxGroupStyle.Styles;

// `CheckboxGroup`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiCheckboxGroup<Msg, RV, RF>>[0],
  options: Parameters<typeof UiCheckboxGroup<Msg, RV, RF>>[1],
) => ReturnType<typeof UiCheckboxGroup<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<CheckboxGroupStyle.Styles>>(
  ...layers: CheckboxGroupStyle.Layers<List, [typeof look]>
): Call => CheckboxGroupStyle.styled(UiCheckboxGroup, look, ...layers);

/**
 * @effect/ui-kit's `CheckboxGroup`, styled by the theme: call it in a view as you would
 * `CheckboxGroup`, and keep `CheckboxGroup` from `@effect/ui-kit` for what names the component.
 * The root is a column: put each checkbox in it with its label, and draw the checkboxes with the
 * theme's `Checkbox`.
 */
export const CheckboxGroup = themed(restyle, {});
