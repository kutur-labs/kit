// Menu on the server, with no browser: the popup in its positioner, its items and their marks.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Button } from "../src/components/button.ts";
import { holdsClear } from "../src/components/menu.css.ts";
import {
  Menu,
  MenuBackdrop,
  MenuCheckboxItem,
  MenuClear,
  MenuContent,
  MenuEmpty,
  MenuInput,
  MenuItem,
  MenuList,
  MenuRadioGroup,
  MenuRadioItem,
  MenuShortcut,
  MenuSubmenuTrigger,
} from "../src/components/menu.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, within } from "./html.ts";
import { Actions } from "./usage/menu.ts";

const actions = (open: boolean) =>
  drawn((h) => Actions(h, open, { opened: did, closed: did, picked: done }));

const nothing = () => undefined;

const events = {
  RequestedOpen: done,
  RequestedClose: done,
  Picked: done,
  Highlighted: nothing,
  Settled: nothing,
  RequestedQuery: nothing,
};

// A menu with a filter, which holds `query`: empty, it lists every item.
const settings = (query: string) =>
  drawn((h: Html.H<Message>) =>
    Menu(h, {
      props: {
        open: true,
        query,
        items: [
          { value: "wrap", label: "Word wrap", checked: true },
          { value: "minimap", label: "Minimap", checked: false },
          { value: "light", label: "Light", checked: true },
          { value: "dark", label: "Dark", checked: false },
          { value: "off", label: "Off", disabled: true },
        ],
      },
      onEmit: events,
      view: (menu) =>
        h.div.children(
          menu.trigger({ element: Button(h).id("view") }).children("View"),
          MenuContent(h, menu, { style: holdsClear }).children(
            MenuInput(h, menu).attr("aria-label", "Filter"),
            MenuClear(h, menu),
            MenuList(h, menu).children(
              MenuCheckboxItem(h, menu, { value: "wrap" }).children("Word wrap"),
              MenuCheckboxItem(h, menu, { value: "minimap" }).children("Minimap"),
              MenuRadioGroup(h, menu).children(
                MenuRadioItem(h, menu, { value: "light" }).children("Light"),
                MenuRadioItem(h, menu, { value: "dark" }).children("Dark"),
              ),
              MenuItem(h, menu, { value: "off", disabled: true }).children("Off"),
              MenuEmpty(h, menu)?.children("No setting matches."),
            ),
          ),
        ),
    }),
  );

describe("Menu", () => {
  // The one part of a menu `MenuContent` leaves out. effect/ui/kit lays the backdrop over the
  // page inline, so its contract lists what it writes: an element built with a declaration its
  // contract lacks is refused, and the view is left out of the page.
  it.effect("draws a backdrop over the page, laid out by effect/ui/kit and transparent", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        Menu(h, {
          props: { open: true, items: [{ value: "rename", label: "Rename" }] },
          onEmit: events,
          view: (menu) =>
            h.div.children(
              menu.trigger({ element: Button(h).id("more") }).children("More"),
              MenuBackdrop(h, menu).attr("data-test", "backdrop"),
              MenuContent(h, menu).children(MenuItem(h, menu, { value: "rename" })),
            ),
        }),
      );

      const backdrop = withAttribute(all, "data-test", "backdrop");

      expect(backdrop.attributes.get("style")).toBe(
        "position:fixed;inset:0;width:auto;height:auto;max-width:none;max-height:none;margin:0;user-select:none;-webkit-user-select:none",
      );
      expect(valueOf(backdrop, "background-color")).toBe("transparent");
      expect(properties(backdrop)).not.toContain("position");
    }),
  );

  it.effect("keeps a closed menu out of the open state, and its trigger's chevron unturned", () =>
    Effect.gen(function* () {
      const closed = yield* actions(false);
      const open = yield* actions(true);
      const chevron = (all: typeof open) => within(all, withAttribute(all, "id", "actions"))[0];

      // effect/ui/kit keeps a closed menu's popover in the page, where the browser hides it.
      expect(withAttribute(closed, "role", "menu").attributes.has("data-open")).toBe(false);
      expect(withAttribute(open, "role", "menu").attributes.has("data-open")).toBe(true);
      expect(withAttribute(closed, "id", "actions").attributes.get("aria-expanded")).toBe("false");
      expect(properties(chevron(closed) ?? withAttribute(closed, "id", "actions"))).not.toContain(
        "rotate",
      );
      expect(valueOf(chevron(open) ?? withAttribute(open, "id", "actions"), "rotate")).toBe(
        "180deg",
      );
    }),
  );

  it.effect("draws the raised list in its positioner, with the caller's items in it", () =>
    Effect.gen(function* () {
      const all = yield* actions(true);
      const menu = withAttribute(all, "role", "menu");
      const items = all.filter((element) => element.attributes.get("role") === "menuitem");

      expect(menu.ancestors[0]?.attributes.get("popover")).toBe("manual");
      expect(menu.attributes.get("aria-labelledby")).toBe("actions");
      expect(items.map(({ text }) => text)).toEqual(["Rename", "Duplicate", "Delete"]);
      expect(properties(menu)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
      // A shortcut stands at its item's end.
      expect(valueOf(withText(all, "F2"), "margin-inline-start")).toBe("auto");
      expect(withText(all, "F2").tag).toBe("kbd");
      expect(withAttribute(all, "role", "separator").ancestors[0]).toBe(menu);
    }),
  );

  it.effect("draws a destructive action in the danger color, and the others in the popup's", () =>
    Effect.gen(function* () {
      const all = yield* actions(true);

      expect(properties(withText(all, "Duplicate"))).not.toContain("color");
      expect(properties(withText(all, "Delete"))).toContain("color");
    }),
  );

  it.effect("dims the disabled item and marks the checked ones", () =>
    Effect.gen(function* () {
      const all = yield* settings("");

      const marks = (label: string) =>
        within(all, withText(all, label)).filter(({ tag }) => tag === "svg");

      expect(valueOf(withText(all, "Off"), "opacity")).toBe(".5");
      expect(properties(withText(all, "Dark"))).not.toContain("opacity");
      expect(withText(all, "Word wrap").attributes.get("aria-checked")).toBe("true");
      expect(marks("Word wrap")).toHaveLength(1);
      expect(marks("Minimap")).toHaveLength(0);
      expect(marks("Light")).toHaveLength(1);
      expect(marks("Dark")).toHaveLength(0);
      expect(withText(all, "Light").ancestors[0]?.attributes.get("role")).toBe("group");
    }),
  );

  it.effect("draws an item's mark after what its caller chains on it", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        Menu(h, {
          props: {
            open: true,
            items: [
              { value: "wrap", label: "Word wrap", checked: true },
              { value: "more", label: "More" },
            ],
          },
          onEmit: events,
          view: (menu) =>
            h.div.children(
              menu.trigger({ element: Button(h) }).children("View"),
              MenuContent(h, menu).children(
                MenuCheckboxItem(h, menu, { value: "wrap" })
                  .id("wrap")
                  .children(h.b.children("Word wrap"), MenuShortcut(h).children("⌥Z")),
                Menu(h, {
                  props: { open: false, items: [], parentItem: "more" },
                  onEmit: events,
                  view: (more) =>
                    MenuSubmenuTrigger(h, menu, more, { value: "more" })
                      .id("more")
                      .children(h.b.children("More")),
                }),
              ),
            ),
        }),
      );

      const inside = (id: string) =>
        all
          .filter((element) => element.ancestors[0] === withAttribute(all, "id", id))
          .map(({ tag }) => tag);

      expect(inside("wrap")).toEqual(["b", "kbd", "span"]);
      expect(inside("more")).toEqual(["b", "span"]);
    }),
  );

  it.effect("draws the filter as a field, with its clear button while there is a query", () =>
    Effect.gen(function* () {
      const empty = yield* settings("");
      const typed = yield* settings("wr");
      const input = withAttribute(typed, "aria-label", "Filter");

      expect(input.tag).toBe("input");
      expect(properties(input)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
      expect(empty.filter(({ tag }) => tag === "button")).toHaveLength(1);
      expect(typed.filter(({ tag }) => tag === "button")).toHaveLength(2);
      // The popup is positioned for the button, which lies over the input's end.
      expect(valueOf(withAttribute(typed, "data-menu-popup"), "position")).toBe("relative");
    }),
  );
});
