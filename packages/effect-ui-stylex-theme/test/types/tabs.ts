// The theme's Tabs as an app uses it.
import type { Same } from "./same.ts";
import type { Tabs as UiTabs } from "@effect/ui-kit";

import { Tabs } from "@kutur-kit/effect-ui-stylex-theme/tabs";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ loud: { textTransform: "uppercase" }, faded: { opacity: 0.4 } });

// The themed function takes what `Tabs` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Tabs<"Selected">>,
  Parameters<typeof UiTabs<"Selected">>
> = true;

// A layer with per-item state, over the theme's.
export const restyled = Tabs.restyle({
  tab: (state) => [styles.loud, state.active && styles.faded],
  panel: (state) => state.transitionStatus === "ending" && styles.faded,
});
