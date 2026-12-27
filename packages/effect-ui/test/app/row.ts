// A row with a button that opens a Menu or a Popover, which the app also opens and closes by its
// state. The browser tests mount it.

import { Button } from "@kutur-kit/ui/button";
import { Menu, MenuContent, MenuItem } from "@kutur-kit/ui/menu";
import { Popover, PopoverContent, PopoverTitle } from "@kutur-kit/ui/popover";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const actions = [
  { value: "rename", label: "Rename" },
  { value: "delete", label: "Delete" },
];

export const Message = UiSchema.TaggedEnum({ Opened: {}, Closed: {} });

export const Row = Html.component({
  name: "Row",
  props: Schema.Struct({
    popup: Schema.Literals(["menu", "popover"]),
    /** Whether the app turns down what the button asks for. */
    declines: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    /** How many times the popup was closed. */
    closed: Schema.Int,
  }),
  message: Message,
}).make({
  init: () => ({ open: false, closed: 0 }),

  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false, closed: (closed) => closed + 1 }),
  },

  view: (h, { open }) => {
    const props = { open, align: "start", sideOffset: 6 } as const;

    const events = {
      RequestedOpen: () => (h.props.declines === true ? undefined : Message.Opened()),
      RequestedClose: () => Message.Closed(),
      Settled: () => undefined,
    };

    // An id of its own, as in share.ts.
    const button = Button(h).id("row");

    return h.props.popup === "menu"
      ? Menu(h, {
          props: { ...props, items: actions },
          onEmit: {
            ...events,
            Picked: () => undefined,
            Highlighted: () => undefined,
            RequestedQuery: () => undefined,
          },
          view: (menu) =>
            h.div.children(
              menu.trigger({ element: button }).children("Actions"),
              MenuContent(h, menu).children(
                actions.map((action) =>
                  MenuItem(h, menu, action).key(action.value).children(action.label),
                ),
              ),
            ),
        })
      : Popover(h, {
          props,
          onEmit: events,
          view: (popover) =>
            h.div.children(
              popover.trigger({ element: button }).children("Actions"),
              PopoverContent(h, popover)?.children(
                PopoverTitle(h, popover).children("Row"),
                popover.close(Button(h)).children("Done"),
              ),
            ),
        });
  },
});
