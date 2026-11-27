import type { AppRoute as Route } from "./routes.ts";
import type { View } from "@effect/ui";
import type { Html } from "@effect/ui/html";

import { NavigationMenu } from "@effect/ui-kit";
import { NavigationMenuStyle, sx } from "@kutur-kit/effect-ui-stylex";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  size,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { pagesByGroup } from "./pages.ts";
import { AppRoute } from "./routes.ts";

// The pages as links under their groups' headings: the sidebar, and on a screen too narrow for
// it, the same links in a dialog. Site navigation is links rather than a menu of actions: each
// opens like any link, and the current one carries aria-current.

const styles = stylex.create({
  list: { display: "grid", gap: space.lg, margin: 0, padding: 0, listStyle: "none" },
  group: { display: "grid", gap: 1 },
  links: { display: "grid", gap: 1, margin: 0, padding: 0, listStyle: "none" },
  heading: {
    margin: 0,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    color: color.muted,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.xs,
  },
  // Every link has one weight, so the current one moves nothing. A row of the list tall enough
  // for a finger, as its neighbours start where it ends.
  link: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    minBlockSize: size.control,
    paddingInline: space.sm,
    borderRadius: radius.control,
    outlineColor: color.accent,
    outlineOffset: -2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, "@media (hover: hover)": color.subtle },
    },
    color: {
      default: color.muted,
      ":hover": { default: null, "@media (hover: hover)": color.text },
    },
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.md,
    textDecorationLine: "none",
  },
  // Forced colors keep neither fill nor text color, so the current page takes the system's
  // selection colors there.
  current: {
    backgroundColor: { default: color.subtle, "@media (forced-colors: active)": "Highlight" },
    color: { default: color.text, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
});

// The theme has no NavigationMenu yet, so the gallery styles @effect/ui-kit's with the core.
const Links = NavigationMenuStyle.styled(NavigationMenu, {
  list: styles.list,
  link: (state) => [styles.link, state.active && styles.current],
});

/**
 * The links to every page, the one `route` shows marked as current. `key` tells this menu from
 * the page's other one, and names its landmark apart from it.
 */
export const links = <Msg>(
  h: Html.H<Msg>,
  { key, label, route }: Readonly<{ key: string; label: string; route: Route }>,
): View.Child<Msg> =>
  Links(h, {
    key,
    props: { orientation: "vertical" },
    view: (menu) =>
      menu.root(h.nav.attr("aria-label", label)).children(
        menu.list(h.ul).children(
          pagesByGroup.map(({ group, pages }) =>
            h.li
              .key(group)
              .class(sx(styles.group))
              .children(
                h.h2.class(sx(styles.heading)).children(group),
                h.ul.class(sx(styles.links)).children(
                  pages.map(({ component, slug }) =>
                    menu.item(h.li.key(slug)).children(
                      menu
                        .link({
                          element: h.a.attr(
                            "href",
                            AppRoute.print(AppRoute.Component({ params: { slug } })),
                          ),
                          active: AppRoute.guards.Component(route) && route.params.slug === slug,
                        })
                        .children(component),
                    ),
                  ),
                ),
              ),
          ),
        ),
      ),
  });
