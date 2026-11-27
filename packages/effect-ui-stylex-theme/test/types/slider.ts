// The theme's Slider as an app uses it.
import type { Same } from "./same.ts";
import type { Slider as UiSlider } from "@effect/ui-kit";

import { Slider } from "@kutur-kit/effect-ui-stylex-theme/slider";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ square: { borderRadius: 2 }, raised: { zIndex: 1 } });

// The themed function takes what `Slider` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Slider<"Moved">>,
  Parameters<typeof UiSlider<"Moved">>
> = true;

// A layer with each part's own state, over the theme's.
export const restyled = Slider.restyle({
  track: (state) => state.orientation === "vertical" && styles.square,
  thumb: (state) => [styles.square, state.dragging && state.index === 1 && styles.raised],
});
