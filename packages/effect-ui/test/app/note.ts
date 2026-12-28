// A Popover or a Menu that names a key as what opened it and draws no trigger, as one that a key on
// a button drawn elsewhere opens. The scene test and the browser tests mount it.

import { MenuContent, MenuItem } from "@kutur-kit/ui/menu";
import { PopoverPopup, PopoverPositioner } from "@kutur-kit/ui/popover";
import { Effect, Schema } from "effect";
import { Component, Mount, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { Menu, Popover } from "effect/ui/kit";

export const Watch = Mount.make("Watch", {}, (_node: HTMLElement) =>
  Effect.succeed(Component.noop),
);

export const Message = UiSchema.TaggedEnum({ Pressed: {} });

const reminder = { value: "milk", label: "Remember the milk." };

export const Note = Html.component({
  name: "Note",
  props: Schema.Struct({ popup: Schema.Literals(["popover", "menu"]) }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ open: false }),
  update: { Pressed: ($) => $.evolve({ open: !$.model.open }) },
  view: (h, { open }) => {
    // As a key on a trigger drawn elsewhere has it: the one that scrolls.
    const props = { open, openMethod: "keyboard" } as const;

    const events = {
      RequestedOpen: () => undefined,
      RequestedClose: () => undefined,
      Settled: () => undefined,
    };

    return h.div.children(
      h.button.on("click", Message.Pressed()).children("Note"),
      h.props.popup === "menu"
        ? Menu(h, {
            props: { ...props, items: [reminder] },
            onEmit: {
              ...events,
              Picked: () => undefined,
              Highlighted: () => undefined,
              RequestedQuery: () => undefined,
            },
            view: (menu) =>
              MenuContent(h, menu).children(MenuItem(h, menu, reminder).children(reminder.label)),
          })
        : Popover(h, {
            props,
            onEmit: events,
            view: (popover) =>
              h.div.children(
                popover
                  .portal(h.div)
                  ?.children(
                    PopoverPositioner(h, popover)
                      .onMount(Watch())
                      .children(PopoverPopup(h, popover).children(reminder.label)),
                  ),
              ),
          }),
    );
  },
});
