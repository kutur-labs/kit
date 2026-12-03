// Menubar: a bar of menus. Each menu is a `Menu` whose trigger is a ghost `Button`, and the app
// holds which one is open.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Menu, MenuContent, MenuItem } from "@kutur-kit/effect-ui-stylex/menu";
import { Menubar, MenubarRoot } from "@kutur-kit/effect-ui-stylex/menubar";

const menus = [
  {
    name: "file",
    label: "File",
    items: [
      { value: "new", label: "New" },
      { value: "open", label: "Open…" },
    ],
  },
  {
    name: "edit",
    label: "Edit",
    items: [
      { value: "undo", label: "Undo" },
      { value: "redo", label: "Redo" },
    ],
  },
] as const;

export const EditorBar = <Msg>(
  h: Html.H<Msg>,
  open: string | null,
  on: Readonly<{
    opened: (name: string) => Msg;
    closed: (name: string) => Msg;
    picked: (action: string) => Msg;
  }>,
) =>
  Menubar(h, {
    props: {},
    view: (menubar) =>
      MenubarRoot(h, menubar)
        .attr("aria-label", "Editor")
        .children(
          menus.map(({ name, label, items }) =>
            Menu(h, {
              key: name,
              props: { open: open === name, items, align: "start", sideOffset: 6 },
              onEmit: {
                RequestedOpen: () => on.opened(name),
                RequestedClose: () => on.closed(name),
                Picked: (event) => on.picked(event.value),
                Highlighted: () => undefined,
                Settled: () => undefined,
                RequestedQuery: () => undefined,
              },
              view: (menu) =>
                h.div.children(
                  menu
                    .trigger({ element: Button(h, { variant: "ghost", active: menu.open }) })
                    .children(label),
                  MenuContent(h, menu).children(
                    items.map((item) =>
                      MenuItem(h, menu, item).key(item.value).children(item.label),
                    ),
                  ),
                ),
            }),
          ),
        ),
  });
