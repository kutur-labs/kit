// Menu: a raised list of actions beside its trigger, which takes a `Button` with a chevron in its
// end cap. The menu is told its items, and each drawn item names its own.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Menu,
  MenuChevron,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuShortcut,
} from "@kutur-kit/effect-ui-stylex/menu";

const actions = [
  { value: "rename", label: "Rename" },
  { value: "duplicate", label: "Duplicate" },
  { value: "delete", label: "Delete" },
] as const;

export const Actions = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg; picked: (action: string) => Msg }>,
) =>
  Menu(h, {
    props: { open, items: actions, align: "start", sideOffset: 6 },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Picked: (event) => on.picked(event.value),
      Highlighted: () => undefined,
      Settled: () => undefined,
      RequestedQuery: () => undefined,
    },
    view: (menu) =>
      h.div.children(
        menu
          .trigger({ element: Button(h, { icon: "end", active: menu.open }).id("actions") })
          .children("Actions", MenuChevron(h, menu)),
        MenuContent(h, menu).children(
          MenuItem(h, menu, { value: "rename" }).children("Rename", MenuShortcut(h).children("F2")),
          MenuItem(h, menu, { value: "duplicate" }).children("Duplicate"),
          MenuSeparator(h, menu),
          MenuItem(h, menu, { value: "delete" }, { danger: true }).children("Delete"),
        ),
      ),
  });
