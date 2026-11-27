// The theme's Meter as an app uses it.
import type { Same } from "./same.ts";
import type { Meter as UiMeter } from "@effect/ui-kit";

import { Meter } from "@kutur-kit/effect-ui-stylex-theme/meter";
import { color } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  thick: { blockSize: "0.5rem" },
  full: { backgroundColor: color.danger },
});

// The themed function takes what `Meter` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Meter<"Pressed">>,
  Parameters<typeof UiMeter<"Pressed">>
> = true;

// A layer over the theme's; the parts have no state.
export const restyled = Meter.restyle({ track: styles.thick, indicator: styles.full });
