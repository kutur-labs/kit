// A page with the theme's NavigationMenu, in a row and in a column, which the browser tests mount
// and audit.
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { NavigationMenu } from "@kutur-kit/effect-ui-stylex-theme/navigation-menu";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // A column of links needs a width of its own.
  sidebar: { inlineSize: "12rem" },
});

const pages = [
  { path: "#home", label: "Home" },
  { path: "#docs", label: "Docs" },
  { path: "#blog", label: "Blog" },
];

// The theme's NavigationMenu with its layer for a column, made once.
const Sidebar = NavigationMenu.restyle(NavigationMenu.vertical, { root: styles.sidebar });

export const SiteNav = Html.component({
  name: "SiteNav",
  props: Schema.Struct({
    orientation: Schema.Literals(["horizontal", "vertical"]),
    // The path of the page being shown.
    path: Schema.String,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.class(sx(styles.page)).children(
      (h.props.orientation === "vertical" ? Sidebar : NavigationMenu)(h, {
        props: { orientation: h.props.orientation },
        view: (navigation) =>
          navigation
            .root(h.nav.attr("aria-label", "Main"))
            .children(
              navigation
                .list(h.ul)
                .children(
                  pages.map(({ label, path }) =>
                    navigation
                      .item(h.li.key(path))
                      .children(
                        navigation
                          .link({ element: h.a.attr("href", path), active: path === h.props.path })
                          .children(label),
                      ),
                  ),
                ),
            ),
      }),
    ),
});
