// The theme's RadioGroup as an app uses it.
import type { Same } from "./same.ts";
import type { RadioGroup as UiRadioGroup } from "@effect/ui-kit";

import { RadioGroup } from "@kutur-kit/effect-ui-stylex-theme/radio-group";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, round: { borderRadius: 9999 } });

// The themed function takes what `RadioGroup` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof RadioGroup<"Picked">>,
  Parameters<typeof UiRadioGroup<"Picked">>
> = true;

// What it returns is what `RadioGroup` returns.
export const sameResult: Same<
  ReturnType<typeof RadioGroup<"Picked">>,
  ReturnType<typeof UiRadioGroup<"Picked">>
> = true;

// A layer over the theme's, where a state function gets its part's state.
export const restyled: Same<
  Parameters<ReturnType<typeof RadioGroup.restyle>>,
  Parameters<typeof UiRadioGroup>
> = true;

export const byState = RadioGroup.restyle({
  radio: (state) => state.checked && styles.wide,
  indicator: (state) => state.transitionStatus === "ending" && styles.round,
});
