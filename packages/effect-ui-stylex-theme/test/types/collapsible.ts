// The theme's Collapsible as an app uses it.
import type { Same } from "./same.ts";
import type { Collapsible as UiCollapsible } from "@effect/ui-kit";

import { Collapsible } from "@kutur-kit/effect-ui-stylex-theme/collapsible";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ strong: { fontWeight: 600 }, plain: { opacity: 1 } });

// The themed function takes what `Collapsible` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Collapsible<"Toggled">>,
  Parameters<typeof UiCollapsible<"Toggled">>
> = true;

// A layer with each part's own state, over the theme's.
export const restyled = Collapsible.restyle({
  trigger: (state) => state.panelOpen && styles.strong,
  panel: (state) => state.transitionStatus === "ending" && styles.plain,
});
