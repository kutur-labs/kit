// DrawerProvider: the page behind the drawers below it, drawn.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiDrawer from "effect/ui/kit/Drawer";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { background, indent } from "./drawer-provider.css.ts";

// The component itself is effect/ui/kit's: put it around the page, and the drawers below it.
export { DrawerProvider } from "effect/ui/kit/Drawer";

/** What `DrawerProvider`'s view gets: its parts, and whether a drawer below it shows. */
export type DrawerProviderParts = Component.Headless.Parts<typeof UiDrawer.DrawerProvider>;

/** The page around the drawers below a `DrawerProvider`, which steps back while one shows. */
export const DrawerProviderIndent = <Msg>(
  h: Html.H<Msg>,
  provider: Pick<DrawerProviderParts, "indent" | "active">,
  options: Recipe.Options<typeof indent, "active"> = {},
) =>
  Style.on(h, "div", indent, {
    props: { active: provider.active },
    override: options.style,
    part: provider.indent,
  });

/** The dim behind the page that shows around it once it has stepped back. */
export const DrawerProviderIndentBackground = <Msg>(
  h: Html.H<Msg>,
  provider: Pick<DrawerProviderParts, "indentBackground" | "active">,
) =>
  Style.on(h, "div", background, {
    props: { active: provider.active },
    part: provider.indentBackground,
  });
