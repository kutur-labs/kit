// NavigationMenu: the elements of effect/ui/kit's NavigationMenu, drawn. Each takes the view's
// `h` and the parts `NavigationMenu` hands its view, applies its own part and returns the
// element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiNavigationMenu from "effect/ui/kit/NavigationMenu";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { item, link, list, root } from "./navigation-menu.css.ts";

export { NavigationMenu } from "effect/ui/kit/NavigationMenu";

/** What `NavigationMenu`'s view gets: its parts. */
export type NavigationMenuParts = Component.Headless.Parts<typeof UiNavigationMenu.NavigationMenu>;

/** The `<nav>` landmark. Name it with `aria-label` when the page has another. */
export const NavigationMenuRoot = <Msg>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "root">,
  options: Recipe.Options<typeof root> = {},
) => Style.on(h, "nav", root, { override: options.style, part: navigation.root });

/**
 * The `<ul>` of the links: a row that wraps, or a column. effect/ui/kit writes its orientation
 * on no part, so pass the `orientation` the menu has.
 */
export const NavigationMenuList = <Msg>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "list">,
  options: Recipe.Options<typeof list> = {},
) =>
  Style.on(h, "ul", list, {
    props: { orientation: options.orientation, size: options.size },
    override: options.style,
    part: navigation.list,
  });

/** The `<li>` around one link. */
export const NavigationMenuItem = <Msg>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "item">,
  options: Recipe.Options<typeof item> = {},
) => Style.on(h, "li", item, { override: options.style, part: navigation.item });

/**
 * A link, as `<a>`: chain its `href` and its label on it. `active` marks the link to the page
 * being shown, with `aria-current="page"`.
 */
export const NavigationMenuLink = <Msg>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "link">,
  options: Recipe.Options<typeof link> = {},
) =>
  Style.on(h, "a", link, {
    props: { active: options.active === true },
    override: options.style,
    part: (element) => navigation.link({ element, active: options.active }),
  });
