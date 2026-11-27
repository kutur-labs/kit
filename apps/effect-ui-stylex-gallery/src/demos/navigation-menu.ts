import type { Demo } from "../demo.ts";

import { Html } from "@effect/ui/html";
import { NavigationMenu } from "@kutur-kit/effect-ui-stylex-theme/navigation-menu";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // A column of links needs a width of its own.
  sidebar: { inlineSize: "12rem" },
});

// Pages of this gallery whose components also move focus with the arrow keys. Each link opens
// like any link, and the one to this page is the current one.
const related = [
  { path: "/menu", label: "Menu" },
  { path: "/navigation-menu", label: "NavigationMenu" },
  { path: "/tabs", label: "Tabs" },
  { path: "/toolbar", label: "Toolbar" },
];

const current = "/navigation-menu";

// The theme's NavigationMenu with its layer for a column, made once.
const Sidebar = NavigationMenu.restyle(NavigationMenu.vertical, { root: styles.sidebar });

// The related pages as links. `Styled` is the theme's NavigationMenu or a restyled one, and
// `label` names the landmark apart from the page's others.
const links = <Msg>(
  h: Html.H<Msg>,
  Styled: typeof Sidebar,
  { label, orientation }: Readonly<{ label: string; orientation: "horizontal" | "vertical" }>,
) =>
  Styled(h, {
    key: orientation,
    props: { orientation },
    view: (navigation) =>
      navigation
        .root(h.nav.attr("aria-label", label))
        .children(
          navigation
            .list(h.ul)
            .children(
              related.map(({ label, path }) =>
                navigation
                  .item(h.li.key(path))
                  .children(
                    navigation
                      .link({ element: h.a.attr("href", path), active: path === current })
                      .children(label),
                  ),
              ),
            ),
        ),
  });

const NavigationMenuDemo = Html.component({
  name: "NavigationMenuDemo",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    sections(h).children(
      canvas(h, "demo").children(
        links(h, NavigationMenu, { label: "Related pages", orientation: "horizontal" }),
      ),
      example(
        h,
        {
          heading: "Vertical",
          caption:
            "The layer stands the links under each other, as wide as each other, and the prop gives Up and Down to move between them.",
          code: "NavigationMenu.restyle(NavigationMenu.vertical, { root: styles.sidebar })",
        },
        canvas(h, "vertical").children(
          links(h, Sidebar, { label: "Related pages, in a column", orientation: "vertical" }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Lists and menus",
  summary: "Links to the pages of a site, marking the current one.",
  page: (h) => NavigationMenuDemo(h, {}),
};
