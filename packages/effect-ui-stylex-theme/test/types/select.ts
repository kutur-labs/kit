// The theme's Select as an app uses it.
import type { Same } from "./same.ts";
import type { Select as UiSelect } from "@effect/ui-kit";

import { Select } from "@kutur-kit/effect-ui-stylex-theme/select";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, strong: { fontWeight: 600 } });

// The themed function takes what `Select` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Select<"Picked">>,
  Parameters<typeof UiSelect<"Picked">>
> = true;

// A layer with the trigger's and an item's state, over the theme's.
export const restyled = Select.restyle({
  trigger: (state) => [styles.wide, state.placeholder && styles.strong],
  item: (state) => state.selected && styles.strong,
  scrollUpArrow: (state) => state.side === "none" && styles.strong,
});
