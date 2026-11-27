// The theme's Combobox as an app uses it.
import type { Same } from "./same.ts";
import type { Combobox as UiCombobox } from "@effect/ui-kit";

import { Combobox } from "@kutur-kit/effect-ui-stylex-theme/combobox";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, strong: { fontWeight: 600 } });

// The themed function takes what `Combobox` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Combobox<"Picked">>,
  Parameters<typeof UiCombobox<"Picked">>
> = true;

// A layer with the state of the parts a combobox has of its own, over the theme's.
export const restyled = Combobox.restyle({
  inputGroup: (state) => [styles.wide, state.placeholder && styles.strong],
  item: (state) => state.selected && styles.strong,
  chip: (state) => state.disabled && styles.strong,
});
