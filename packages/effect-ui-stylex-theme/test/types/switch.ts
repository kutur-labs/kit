// The theme's Switch as an app uses it.
import type { Switch as UiSwitch } from "@effect/ui-kit";

import { Switch } from "@kutur-kit/effect-ui-stylex-theme/switch";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ square: { borderRadius: 2 }, tall: { blockSize: "1.5rem" } });

// What `Switch` is assignable to, the themed one is too, and so is what `restyle` returns.
export const sameCall: typeof UiSwitch = Switch;

export const restyled: typeof UiSwitch = Switch.restyle(
  { root: styles.square, thumb: styles.square },
  { root: (state) => state.readOnly && styles.tall },
);
