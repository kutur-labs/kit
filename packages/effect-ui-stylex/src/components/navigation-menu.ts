// NavigationMenu: the elements of effect/ui/kit's NavigationMenu, drawn. Each takes the view's
// `h` and the parts `NavigationMenu` hands its view, applies its own part and returns the
// builder: a row or a column of links, the one to the page being shown filled.

import type { Orientation, Size } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as NavigationMenu from "effect/ui/kit/NavigationMenu";

import * as stylex from "@stylexjs/stylex";

import { control, focus, sizes, tones, variants } from "../design/looks.ts";
import { color, space } from "../design/tokens.stylex.ts";

export { NavigationMenu } from "effect/ui/kit/NavigationMenu";

/** What `NavigationMenu`'s view gets: its parts. */
export type NavigationMenuParts = Component.Headless.Parts<typeof NavigationMenu.NavigationMenu>;

const s = stylex.create({
  root: { minInlineSize: 0 },
  // The links side by side, on as many lines as they need. A <ul>, whose marks, margin and padding
  // the browser sets.
  list: {
    display: "flex",
    flexWrap: "wrap",
    gap: space.x1,
    margin: 0,
    padding: 0,
    listStyleType: "none",
  },
  // Under each other, each as wide as the column.
  vertical: { flexDirection: "column", flexWrap: "nowrap" },
  item: { display: "flex" },
  // A ghost button whose label is quiet until the pointer or the page names it. It fills its item,
  // so a column's links are as wide as each other, and starts its label where a button does.
  link: {
    flexGrow: 1,
    justifyContent: "flex-start",
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
  },
  // The link to the page being shown: filled as a ghost button under the pointer, in the text's
  // color.
  // Forced colors drop fills, so there it takes the system's selection colors.
  current: {
    backgroundColor: { default: color.toneSoft, "@media (forced-colors: active)": "Highlight" },
    color: { default: color.fg, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
});

/** The `<nav>` landmark. Name it with `aria-label` when the page has another. */
export const NavigationMenuRoot = <Msg>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "root">,
  options: Styled = {},
) => navigation.root(h.nav.attrs(stylex.attrs(s.root, options.style)));

/**
 * The `<ul>` of the links: a row that wraps, or a column. effect/ui/kit writes its orientation on
 * no part, so pass the `orientation` the menu has.
 */
export const NavigationMenuList = <Msg>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "list">,
  options: Styled &
    Readonly<{
      orientation?: Orientation | undefined;
      /** Left out, the size around the menu, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  navigation.list(
    h.ul.attrs(
      stylex.attrs(
        options.size !== undefined && sizes[options.size],
        s.list,
        options.orientation === "vertical" && s.vertical,
        options.style,
      ),
    ),
  );

/** The `<li>` around one link. */
export const NavigationMenuItem = <Msg>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "item">,
  options: Styled = {},
) => navigation.item(h.li.attrs(stylex.attrs(s.item, options.style)));

/**
 * A link, as `<a>`: chain its `href` and its label on it. `active` marks the link to the page
 * being shown, with `aria-current="page"`. Pass `element` for a link of the app's router.
 */
export const NavigationMenuLink = <Msg, R = never>(
  h: Html.H<Msg>,
  navigation: Pick<NavigationMenuParts, "link">,
  options: Styled<Not<"boxShadow">> &
    Readonly<{
      active?: boolean | undefined;
      element?: Html.Element<Msg, R, Html.EventsOf<"a">, HTMLAnchorElement, "a"> | undefined;
    }> = {},
) =>
  navigation.link({
    element: (options.element ?? h.a).attrs(
      stylex.attrs(
        focus.ring,
        control.base,
        tones.neutral,
        variants.ghost,
        s.link,
        options.active === true && s.current,
        options.style,
      ),
    ),
    active: options.active,
  });
