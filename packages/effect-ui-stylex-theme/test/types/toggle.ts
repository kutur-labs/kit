// The theme's Toggle as an app uses it.
import type { Toggle as UiToggle } from "@effect/ui-kit";

import { Toggle } from "@kutur-kit/effect-ui-stylex-theme/toggle";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ square: { paddingInline: 0 }, strong: { fontWeight: 700 } });

// What `Toggle` is assignable to, the themed one is too, and so is what `restyle` returns.
export const sameCall: typeof UiToggle = Toggle;

// A state function in a layer gets the part's state.
export const restyled: typeof UiToggle = Toggle.restyle(
  { root: styles.square },
  { root: (state) => state.pressed && !state.disabled && styles.strong },
);
