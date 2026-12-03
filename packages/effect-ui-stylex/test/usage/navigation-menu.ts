// NavigationMenu: links to the pages of a site, the one to the page being shown marked as
// current.

import type { Html } from "effect/ui/html";

import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuRoot,
} from "@kutur-kit/effect-ui-stylex/navigation-menu";

const pages = [
  { href: "/", label: "Overview" },
  { href: "/deployments", label: "Deployments" },
  { href: "/settings", label: "Settings" },
] as const;

export const Pages = <Msg>(h: Html.H<Msg>, current: string) =>
  NavigationMenu(h, {
    props: { value: null },
    view: (navigation) =>
      NavigationMenuRoot(h, navigation)
        .attr("aria-label", "Project")
        .children(
          NavigationMenuList(h, navigation).children(
            pages.map(({ href, label }) =>
              NavigationMenuItem(h, navigation).children(
                NavigationMenuLink(h, navigation, { active: href === current })
                  .attr("href", href)
                  .children(label),
              ),
            ),
          ),
        ),
  });
