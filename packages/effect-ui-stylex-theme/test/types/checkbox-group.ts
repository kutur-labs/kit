// The theme's CheckboxGroup as an app uses it.
import type { Same } from "./same.ts";
import type { CheckboxGroup as UiCheckboxGroup } from "@effect/ui-kit";

import { CheckboxGroup } from "@kutur-kit/effect-ui-stylex-theme/checkbox-group";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `CheckboxGroup` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof CheckboxGroup<"Updated">>,
  Parameters<typeof UiCheckboxGroup<"Updated">>
> = true;

// What it returns is what `CheckboxGroup` returns.
export const sameResult: Same<
  ReturnType<typeof CheckboxGroup<"Updated">>,
  ReturnType<typeof UiCheckboxGroup<"Updated">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof CheckboxGroup.restyle>>,
  Parameters<typeof UiCheckboxGroup>
> = true;

export const byState = CheckboxGroup.restyle({
  root: (state) => [styles.wide, state.disabled && styles.round],
});
