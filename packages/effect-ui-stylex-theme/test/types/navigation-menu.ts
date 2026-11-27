// The theme's NavigationMenu as an app uses it.
import type { Same } from "./same.ts";
import type { NavigationMenu as UiNavigationMenu } from "@effect/ui-kit";

import { NavigationMenu } from "@kutur-kit/effect-ui-stylex-theme/navigation-menu";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ strong: { fontWeight: 600 } });

// The themed function takes what `NavigationMenu` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof NavigationMenu<"Followed">>,
  Parameters<typeof UiNavigationMenu<"Followed">>
> = true;

// The theme's layer for a column, then one with the link's state.
export const restyled = NavigationMenu.restyle(NavigationMenu.vertical, {
  link: (state) => state.active && styles.strong,
});
