// The theme's Field as an app uses it.
import type { Same } from "./same.ts";
import type { Field as UiField } from "@effect/ui-kit";

import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `Field` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Field<"Changed">>,
  Parameters<typeof UiField<"Changed">>
> = true;

// What it returns is what `Field` returns.
export const sameResult: Same<
  ReturnType<typeof Field<"Changed">>,
  ReturnType<typeof UiField<"Changed">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof Field.restyle>>,
  Parameters<typeof UiField>
> = true;

export const byState = Field.restyle({
  control: (state) => state.touched && styles.round,
  error: (state) => state.invalid && styles.wide,
});
