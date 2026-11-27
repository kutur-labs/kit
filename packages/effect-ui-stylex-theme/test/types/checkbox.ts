// The theme's Checkbox as an app uses it.
import type { Same } from "./same.ts";
import type { Checkbox as UiCheckbox } from "@effect/ui-kit";

import { Checkbox } from "@kutur-kit/effect-ui-stylex-theme/checkbox";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `Checkbox` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Checkbox<"Toggled">>,
  Parameters<typeof UiCheckbox<"Toggled">>
> = true;

// What it returns is what `Checkbox` returns.
export const sameResult: Same<
  ReturnType<typeof Checkbox<"Toggled">>,
  ReturnType<typeof UiCheckbox<"Toggled">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof Checkbox.restyle>>,
  Parameters<typeof UiCheckbox>
> = true;

export const byState = Checkbox.restyle({
  root: (state) => [styles.round, state.parent && styles.wide],
  indicator: (state) => state.indeterminate && styles.round,
});
