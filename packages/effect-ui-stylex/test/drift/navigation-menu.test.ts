// What NavigationMenuStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's NavigationMenu writes on each part, which LinkState is read from, and that it
// writes no inline declaration a part's styles would lose to. test/types/parts.ts checks the
// parts.
import { NavigationMenu } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "list", "item", "link"] as const;

const scene = (props: Parameters<typeof NavigationMenu.init>[0]) =>
  Scene.start(NavigationMenu, props, {
    elements: Html,
    view: (navigationMenu, h) =>
      navigationMenu.root(h.nav.attr("data-testid", "root")).children(
        navigationMenu.list(h.ul.attr("data-testid", "list")).children(
          navigationMenu.item(h.li.attr("data-testid", "item")).children(
            navigationMenu.link({
              element: h.a.attrs({ "data-testid": "link", href: "/" }),
              active: true,
            }),
          ),
          navigationMenu.item(h.li.attr("data-testid", "item")).children(
            navigationMenu.link({
              element: h.a.attrs({ "data-testid": "link", href: "/people" }),
              active: false,
            }),
          ),
          navigationMenu.item(h.li.attr("data-testid", "item")).children(
            navigationMenu.link({
              element: h.a.attrs({ "data-testid": "link", href: "/files" }),
            }),
          ),
        ),
      ),
  });

// Every state the view draws a part in: an active link and two others, in both orientations.
const scenes = () => [scene({}), scene({ orientation: "vertical" })];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attribute NavigationMenuStyle's LinkState is read from", () => {
  const found = seen();
  const links = scene({}).all(Locator.testId("link"));

  // data-navigation-menu-link is how the list finds its own links: each holds the same id.
  const own = links[0]?.attrs?.["data-navigation-menu-link"];

  expect(own).toEqual(expect.any(String));

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes NavigationMenu's view writes changed. Read each State in src/navigation-menu-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    root: {},
    list: {},
    item: {},
    link: { "data-active": [""], "data-navigation-menu-link": [own] },
  });

  // Only the link drawn with `active: true` has the flag.
  expect(links.map((link) => link.attrs?.["data-active"])).toEqual(["", undefined, undefined]);
});

it("@effect/ui-kit's view writes no inline style on NavigationMenu's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"NavigationMenu">()({ root: [], list: [], item: [], link: [] }),
  );
});
