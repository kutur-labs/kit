// The theme's DateField as an app uses it.
import type { Same } from "./same.ts";
import type { DateField as UiDateField } from "@effect/ui-kit";

import { DateField } from "@kutur-kit/effect-ui-stylex-theme/date-field";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ narrow: { maxInlineSize: "10rem" }, marked: { fontWeight: 700 } });

// The themed function takes what `DateField` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof DateField<"Committed">>,
  Parameters<typeof UiDateField<"Committed">>
> = true;

// A layer with the input's state, over the theme's.
export const restyled = DateField.restyle({
  input: (state) => [styles.narrow, state.required && styles.marked],
});
