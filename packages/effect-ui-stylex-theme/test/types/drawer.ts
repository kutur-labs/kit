// The theme's Drawer and DrawerProvider as an app uses them.
import type { Same } from "./same.ts";
import type { Drawer as UiDrawer, DrawerProvider as UiDrawerProvider } from "@effect/ui-kit";
import type { DrawerStyle } from "@kutur-kit/effect-ui-stylex";

import { Drawer, DrawerProvider } from "@kutur-kit/effect-ui-stylex-theme/drawer";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  narrow: { maxInlineSize: "16rem" },
  square: { borderRadius: 0 },
  flat: { scale: "none" },
});

// The themed functions take what `Drawer` and `DrawerProvider` take, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Drawer<"Opened" | "Closed">>,
  Parameters<typeof UiDrawer<"Opened" | "Closed">>
> = true;

export const sameProvider: Same<
  Parameters<typeof DrawerProvider<"Opened" | "Closed">>,
  Parameters<typeof UiDrawerProvider<"Opened" | "Closed">>
> = true;

// One layer for the drawer and its provider, with state functions on their parts.
const layer = {
  popup: (state) => [
    state.swipeDirection === "left" && styles.narrow,
    state.expanded && styles.square,
  ],
  indent: (state) => state.active && styles.flat,
} satisfies DrawerStyle.Styles;

export const restyled = Drawer.restyle(layer);

export const restyledProvider = DrawerProvider.restyle(layer);
