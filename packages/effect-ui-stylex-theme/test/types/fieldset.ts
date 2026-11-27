// The theme's Fieldset as an app uses it.
import type { Same } from "./same.ts";
import type { Fieldset as UiFieldset } from "@effect/ui-kit";

import { Fieldset } from "@kutur-kit/effect-ui-stylex-theme/fieldset";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `Fieldset` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Fieldset<"Changed">>,
  Parameters<typeof UiFieldset<"Changed">>
> = true;

// What it returns is what `Fieldset` returns.
export const sameResult: Same<
  ReturnType<typeof Fieldset<"Changed">>,
  ReturnType<typeof UiFieldset<"Changed">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof Fieldset.restyle>>,
  Parameters<typeof UiFieldset>
> = true;

export const byState = Fieldset.restyle({
  root: styles.wide,
  legend: (state) => state.disabled && styles.round,
});
