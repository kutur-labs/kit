// The theme's Input as an app uses it.
import type { Input as UiInput } from "@effect/ui-kit";

import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ narrow: { maxInlineSize: "12rem" }, dim: { opacity: 0.4 } });

// What `Input` is assignable to, the themed one is too, and so is what `restyle` returns.
export const sameCall: typeof UiInput = Input;

export const restyled: typeof UiInput = Input.restyle(
  { root: styles.narrow },
  { root: (state) => state.disabled && styles.dim },
);
