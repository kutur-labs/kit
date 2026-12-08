// Menubar: effect/ui/kit's Menubar, drawn.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiMenubar from "effect/ui/kit/Menubar";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { root } from "./menubar.css.ts";

// The component itself is effect/ui/kit's. Draw each menu inside the root with `Menu`, its
// trigger a `Button` with `variant: "ghost"` and `active: menu.open`.
export { Menubar } from "effect/ui/kit/Menubar";

/** What `Menubar`'s view gets: its parts, and its state as plain values. */
export type MenubarParts = Component.Headless.Parts<typeof UiMenubar.Menubar>;

/**
 * The bar. It sets the small size around its menus' triggers, and itself is a medium control
 * tall. It edges itself with a shadow, so `boxShadow` is not an override's to set: theme
 * `layers`.
 */
export const MenubarRoot = <Msg>(
  h: Html.H<Msg>,
  menubar: Pick<MenubarParts, "root" | "orientation">,
  options: Recipe.Options<typeof root, "orientation"> = {},
) =>
  Style.on(h, "div", root, {
    props: { orientation: menubar.orientation },
    override: options.style,
    part: menubar.root,
  });
