// The theme's Tooltip as an app uses it.
import type { Same } from "./same.ts";
import type { Tooltip as UiTooltip } from "@effect/ui-kit";

import { Tooltip } from "@kutur-kit/effect-ui-stylex-theme/tooltip";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  dotted: { textDecorationLine: "underline", textDecorationStyle: "dotted" },
  wide: { maxInlineSize: "24rem" },
  still: { animationDuration: "0s" },
});

// The themed function takes what `Tooltip` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Tooltip<"Opened" | "Closed">>,
  Parameters<typeof UiTooltip<"Opened" | "Closed">>
> = true;

// A layer with state functions: the theme gives the trigger no look, and a layer may.
export const restyled = Tooltip.restyle({
  trigger: (state) => !state.triggerDisabled && styles.dotted,
  popup: (state) => [styles.wide, state.instant === "delay" && styles.still],
});
