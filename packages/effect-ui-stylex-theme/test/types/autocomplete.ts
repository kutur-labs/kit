// The theme's Autocomplete as an app uses it.
import type { Same } from "./same.ts";
import type { Autocomplete as UiAutocomplete } from "@effect/ui-kit";

import { Autocomplete } from "@kutur-kit/effect-ui-stylex-theme/autocomplete";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "20rem" }, strong: { fontWeight: 600 } });

// The themed function takes what `Autocomplete` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Autocomplete<"Updated">>,
  Parameters<typeof UiAutocomplete<"Updated">>
> = true;

// A layer with a part's state, over the theme's.
export const restyled = Autocomplete.restyle({
  inputGroup: (state) => [styles.wide, state.listEmpty && styles.strong],
  item: (state) => state.highlighted && styles.strong,
  clear: (state) => state.visible && styles.strong,
});
