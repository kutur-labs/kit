// A NavigationMenu as an app writes it: compiles only while `NavigationMenuStyle.styled` keeps
// `NavigationMenu`'s call shape and each part's own, the link's options object included.
import { UiSchema } from "@effect/ui";
import { NavigationMenu } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { NavigationMenuStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  list: { display: "flex", gap: 16, padding: 0, listStyleType: "none" },
  link: {
    color: { default: "dimgray", ":hover": "black" },
    textDecorationLine: "none",
    opacity: { default: 1, ":is([aria-disabled=true])": 0.5 },
  },
  current: { color: "black", fontWeight: 700 },
});

const Links = NavigationMenuStyle.styled(NavigationMenu, {
  list: styles.list,
  link: (state) => [styles.link, state.active && styles.current],
});

const HeaderMessage = UiSchema.TaggedEnum({
  FollowedLink: { page: Schema.String },
  PressedHome: {},
});

export const Header = Html.component({
  name: "Header",
  model: Schema.Struct({ page: Schema.String }),
  message: HeaderMessage,
}).make({
  init: () => ({ page: "home" }),
  update: {
    FollowedLink: ($, { page }) => $.evolve({ page }),
    PressedHome: ($) => $.evolve({ page: "home" }),
  },
  view: (h, model) =>
    Links(h, {
      props: { orientation: "horizontal" },
      view: (navigationMenu) =>
        navigationMenu
          .root(h.nav.attr("aria-label", "Main"))
          .class("header")
          .children(
            navigationMenu.list(h.ul).children(
              navigationMenu.item(h.li).children(
                navigationMenu
                  .link({
                    element: h.a.attr("href", "/").on("click", HeaderMessage.PressedHome()),
                    active: model.page === "home",
                  })
                  .children("Home"),
              ),
              navigationMenu.item(h.li).children(
                // `active` may be left out, and the result still chains.
                navigationMenu
                  .link({
                    element: h.a
                      .attr("href", "/people")
                      .on("click", HeaderMessage.FollowedLink({ page: "people" })),
                  })
                  .class("people")
                  .children("People"),
              ),
            ),
          ),
    }),
});
