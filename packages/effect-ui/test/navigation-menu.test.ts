// NavigationMenu on the server, with no browser: the landmark, its list and its links, the one
// to the page being shown marked.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuRoot,
} from "../src/components/navigation-menu.ts";
import { drawn, type Message } from "./draw.ts";
import { properties, valueOf, valuesWhen, withText } from "./html.ts";
import { Pages } from "./usage/navigation-menu.ts";

const pages = (current: string) => drawn((h) => Pages(h, current));

const listed = (options: Parameters<typeof NavigationMenuList<Message>>[2]) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      NavigationMenu(h, {
        props: { value: null },
        view: (navigation) =>
          NavigationMenuRoot(h, navigation).children(
            NavigationMenuList(h, navigation, options).children(
              NavigationMenuItem(h, navigation).children(
                NavigationMenuLink(h, navigation).attr("href", "/").children("Home"),
              ),
            ),
          ),
      }),
    ),
    (all) => {
      const list = all.find(({ tag }) => tag === "ul");

      if (list === undefined) throw new Error("The menu draws no list.");

      return list;
    },
  );

describe("NavigationMenu", () => {
  it.effect("draws a link in an item of the list in the landmark", () =>
    Effect.gen(function* () {
      const all = yield* pages("/settings");
      const link = withText(all, "Deployments");
      const [item, list, nav] = link.ancestors;

      expect([link.tag, item?.tag, list?.tag, nav?.tag]).toEqual(["a", "li", "ul", "nav"]);
      expect(nav?.attributes.get("aria-label")).toBe("Project");
      expect(link.attributes.get("href")).toBe("/deployments");
      // The browser's list is taken off the `<ul>`, and a link fills its item.
      expect(list === undefined ? undefined : valueOf(list, "list-style-type")).toBe("none");
      expect(valueOf(link, "flex-grow")).toBe("1");
      expect(valueOf(link, "justify-content")).toBe("flex-start");
    }),
  );

  it.effect("fills the link to the page being shown, and only it", () =>
    Effect.gen(function* () {
      const all = yield* pages("/settings");
      const current = all.filter(({ attributes }) => attributes.get("aria-current") === "page");
      const settings = withText(all, "Settings");
      const overview = withText(all, "Overview");

      expect(current).toEqual([settings]);
      expect(valueOf(overview, "background-color")).toBe("transparent");
      expect(valueOf(settings, "background-color")).not.toBe("transparent");
      expect(valueOf(settings, "color")).not.toBe(valueOf(overview, "color"));
      // Forced colors drop fills: the current link is drawn in the system's selection colors.
      expect(valuesWhen(settings, "background-color", "(forced-colors:active)")).toEqual([
        "Highlight",
      ]);
      expect(valuesWhen(overview, "background-color", "(forced-colors:active)")).toEqual([]);
      expect(properties(settings)).not.toContain("forced-color-adjust");
      expect(overview.classes).toEqual(withText(all, "Deployments").classes);
    }),
  );

  it.effect("stands the list as a row that wraps, or as a column", () =>
    Effect.gen(function* () {
      const row = yield* listed({});
      const column = yield* listed({ orientation: "vertical" });

      expect(valueOf(row, "flex-wrap")).toBe("wrap");
      expect(valueOf(row, "flex-direction")).toBeUndefined();
      expect(valueOf(column, "flex-direction")).toBe("column");
      expect(valueOf(column, "flex-wrap")).toBe("nowrap");
    }),
  );

  it.effect("sets a size for its links only when one is given", () =>
    Effect.gen(function* () {
      const inherited = yield* listed({});
      const small = yield* listed({ size: "sm" });

      const added = properties(small).filter(
        (property) => !properties(inherited).includes(property),
      );

      expect(added.length).toBeGreaterThan(0);
      expect(added.every((property) => property.startsWith("--"))).toBe(true);
    }),
  );
});
