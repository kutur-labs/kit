// The theme's ToggleGroup as an app uses it.
import type { Same } from "./same.ts";
import type { ToggleGroup as UiToggleGroup } from "@effect/ui-kit";

import { ToggleGroup } from "@kutur-kit/effect-ui-stylex-theme/toggle-group";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ joined: { gap: 0 }, strong: { fontWeight: 700 } });

// The themed function takes what `ToggleGroup` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof ToggleGroup<"Toggled">>,
  Parameters<typeof UiToggleGroup<"Toggled">>
> = true;

// A layer with each part's own state, over the theme's.
export const restyled = ToggleGroup.restyle({
  root: (state) => state.multiple && styles.joined,
  item: (state) => state.pressed && styles.strong,
});
