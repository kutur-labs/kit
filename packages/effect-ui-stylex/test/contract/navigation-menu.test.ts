import { NavigationMenu } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { NavigationMenuStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and the flag's style sets its own property, so StyleX keeps the flag's class, and a
// part that got another part's styles shows.
const s = stylex.create({
  root: { padding: 8 },
  list: { display: "flex" },
  item: { listStyleType: "none" },
  link: { color: "gray" },
  active: { fontWeight: 700 },
});

const look = {
  root: s.root,
  list: s.list,
  item: s.item,
  link: (state) => [s.link, state.active && s.active],
} satisfies NavigationMenuStyle.Styles;

const Links = NavigationMenuStyle.styled(NavigationMenu, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { padding: 16 },
  list: { display: "grid" },
  item: { listStyleType: "disc" },
  link: { color: "black" },
});

const Relooked = NavigationMenuStyle.styled(NavigationMenu, look, {
  root: later.root,
  list: later.list,
  item: later.item,
  link: later.link,
});

const tracked = ["home", "people"] as const;

const Props = Schema.Struct({ page: Schema.Literals(tracked) });

const header = (Styled: typeof Links) =>
  Html.component({
    name: "Header",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        view: (navigationMenu) =>
          navigationMenu.root(h.nav.attr("data-testid", "root")).children(
            navigationMenu.list(h.ul.attr("data-testid", "list")).children(
              tracked.map((page) =>
                navigationMenu.item(h.li.attr("data-testid", `item-${page}`)).children(
                  // The app's own classes: one on the builder it passes in, replaced by one
                  // chained after.
                  navigationMenu
                    .link({
                      element: h.a.class("before").attr("data-testid", `link-${page}`),
                      active: page === h.props.page,
                    })
                    .class("after")
                    .children(page),
                ),
              ),
              // A link drawn without `active`.
              navigationMenu
                .item(h.li.attr("data-testid", "item-files"))
                .children(navigationMenu.link({ element: h.a.attr("data-testid", "link-files") })),
            ),
          ),
      }),
  });

const Header = header(Links);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A link's classes, without the class the app chained on the part's result.
const linkClasses = (scene: Scene.Steps.Any, page: (typeof tracked)[number] | "files") =>
  classes(scene, `link-${page}`).filter((token) => token !== "after");

describe("NavigationMenuStyle.styled", () => {
  it("styles each link by whether it is the active one", () => {
    const scene = Scene.start(Header, { page: "home" });

    expect(linkClasses(scene, "home")).toEqual(tokensOf(s.link, s.active));
    expect(linkClasses(scene, "people")).toEqual(tokensOf(s.link));
    expect(linkClasses(scene, "files")).toEqual(tokensOf(s.link));

    scene.props({ page: "people" });
    expect(linkClasses(scene, "home")).toEqual(tokensOf(s.link));
    expect(linkClasses(scene, "people")).toEqual(tokensOf(s.link, s.active));
  });

  it("styles the root, the list and each item with their own styles", () => {
    const scene = Scene.start(Header, { page: "home" });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root));
    expect(classes(scene, "list")).toEqual(tokensOf(s.list));
    expect(classes(scene, "item-home")).toEqual(tokensOf(s.item));
    expect(classes(scene, "item-files")).toEqual(tokensOf(s.item));
  });

  it("keeps a link's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Header, { page: "home" });

    expect(classes(scene, "link-home")).toEqual(["after", ...tokensOf(s.link, s.active)].sort());
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(header(Relooked), { page: "home" });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root));
    expect(classes(scene, "list")).toEqual(tokensOf(later.list));
    expect(classes(scene, "item-home")).toEqual(tokensOf(later.item));
    expect(linkClasses(scene, "home")).toEqual(tokensOf(later.link, s.active));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "list", "item", "link"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });
});
