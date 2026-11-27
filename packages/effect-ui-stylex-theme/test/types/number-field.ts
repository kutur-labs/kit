// The theme's NumberField as an app uses it.
import type { Same } from "./same.ts";
import type { NumberField as UiNumberField } from "@effect/ui-kit";

import { NumberField } from "@kutur-kit/effect-ui-stylex-theme/number-field";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `NumberField` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof NumberField<"Updated">>,
  Parameters<typeof UiNumberField<"Updated">>
> = true;

// What it returns is what `NumberField` returns.
export const sameResult: Same<
  ReturnType<typeof NumberField<"Updated">>,
  ReturnType<typeof UiNumberField<"Updated">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof NumberField.restyle>>,
  Parameters<typeof UiNumberField>
> = true;

export const byState = NumberField.restyle({
  input: (state) => state.scrubbing && styles.round,
  scrubAreaCursor: styles.wide,
});
