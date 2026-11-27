// The theme's Toolbar as an app uses it.
import type { Same } from "./same.ts";
import type { Toolbar as UiToolbar } from "@effect/ui-kit";

import { Toolbar } from "@kutur-kit/effect-ui-stylex-theme/toolbar";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  roomy: { gap: "1rem" },
  struck: { textDecorationLine: "line-through" },
  thick: { inlineSize: 2 },
});

// The themed function takes what `Toolbar` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Toolbar<"Pressed">>,
  Parameters<typeof UiToolbar<"Pressed">>
> = true;

// A layer with each part's own state, over the theme's.
export const restyled = Toolbar.restyle({
  root: (state) => state.disabled && styles.roomy,
  button: (state) => state.disabled && !state.focusable && styles.struck,
  separator: (state) => state.orientation === "vertical" && styles.thick,
});
