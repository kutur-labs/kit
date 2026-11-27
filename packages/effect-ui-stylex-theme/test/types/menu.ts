// The theme's Menu, MenuTrigger and ContextMenu as an app uses them.
import type { Same } from "./same.ts";
import type {
  ContextMenu as UiContextMenu,
  Menu as UiMenu,
  MenuTrigger as UiMenuTrigger,
} from "@effect/ui-kit";
import type { MenuStyle } from "@kutur-kit/effect-ui-stylex";

import { ContextMenu, Menu, MenuTrigger } from "@kutur-kit/effect-ui-stylex-theme/menu";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "16rem" }, strong: { fontWeight: 600 } });

// The themed function takes what `Menu` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Menu<"Picked">>,
  Parameters<typeof UiMenu<"Picked">>
> = true;

// What `MenuTrigger` and `ContextMenu` are assignable to, the themed ones are too.
export const sameTrigger: typeof UiMenuTrigger = MenuTrigger;

export const sameContext: typeof UiContextMenu = ContextMenu;

// One layer for the menu, its detached trigger and a context menu, with state functions.
const layer = {
  trigger: (state) => state.popupOpen && styles.strong,
  contextTrigger: (state) => state.popupOpen && styles.strong,
  popup: (state) => [styles.wide, state.nested && styles.strong],
  checkboxItem: (state) => state.checked && styles.strong,
} satisfies MenuStyle.Styles;

export const restyled = Menu.restyle(layer);

export const restyledTrigger: typeof UiMenuTrigger = MenuTrigger.restyle(layer);

export const restyledContext: typeof UiContextMenu = ContextMenu.restyle(layer);
