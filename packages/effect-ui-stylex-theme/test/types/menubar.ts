// The theme's Menubar as an app uses it.
import type { Same } from "./same.ts";
import type { Menubar as UiMenubar } from "@effect/ui-kit";

import { Menubar } from "@kutur-kit/effect-ui-stylex-theme/menubar";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ spaced: { columnGap: "1rem" }, lit: { opacity: 0.9 } });

// The themed function takes what `Menubar` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Menubar<"Opened">>,
  Parameters<typeof UiMenubar<"Opened">>
> = true;

// A layer with the root's state, over the theme's.
export const restyled = Menubar.restyle({
  root: (state) => [
    state.orientation === "horizontal" && styles.spaced,
    state.hasSubmenuOpen && styles.lit,
  ],
});
