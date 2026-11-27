// The theme's OTPField as an app uses it.
import type { Same } from "./same.ts";
import type { OTPField as UiOTPField } from "@effect/ui-kit";

import { OTPField } from "@kutur-kit/effect-ui-stylex-theme/otp-field";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `OTPField` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof OTPField<"Updated">>,
  Parameters<typeof UiOTPField<"Updated">>
> = true;

// What it returns is what `OTPField` returns.
export const sameResult: Same<
  ReturnType<typeof OTPField<"Updated">>,
  ReturnType<typeof UiOTPField<"Updated">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof OTPField.restyle>>,
  Parameters<typeof UiOTPField>
> = true;

export const byState = OTPField.restyle({
  root: (state) => state.complete && styles.wide,
  input: (state) => state.filled && styles.round,
});
