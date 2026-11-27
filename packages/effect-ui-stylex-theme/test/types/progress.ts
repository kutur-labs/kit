// The theme's Progress as an app uses it.
import type { Same } from "./same.ts";
import type { Progress as UiProgress } from "@effect/ui-kit";

import { Progress } from "@kutur-kit/effect-ui-stylex-theme/progress";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ thick: { blockSize: "0.5rem" }, done: { opacity: 0.6 } });

// The themed function takes what `Progress` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Progress<"Pressed">>,
  Parameters<typeof UiProgress<"Pressed">>
> = true;

// A layer with per-part state, over the theme's.
export const restyled = Progress.restyle({
  track: styles.thick,
  indicator: (state) => state.complete && !state.indeterminate && styles.done,
});
