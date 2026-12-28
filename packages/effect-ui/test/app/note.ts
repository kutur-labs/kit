// A Popover that names a key as what opened it and draws no trigger, as one that a key on a button
// drawn elsewhere opens. The scene test and the browser tests mount it.

import { PopoverPopup, PopoverPositioner } from "@kutur-kit/ui/popover";
import { Effect, Schema } from "effect";
import { Component, Mount, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { Popover } from "effect/ui/kit";

export const Watch = Mount.make("Watch", {}, (_node: HTMLElement) =>
  Effect.succeed(Component.noop),
);

export const Message = UiSchema.TaggedEnum({ Pressed: {} });

export const Note = Html.component({
  name: "Note",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ open: false }),
  update: { Pressed: ($) => $.evolve({ open: !$.model.open }) },
  view: (h, { open }) =>
    h.div.children(
      h.button.on("click", Message.Pressed()).children("Note"),
      Popover(h, {
        // As a key on a trigger drawn elsewhere has it: the one that scrolls.
        props: { open, openMethod: "keyboard" },
        onEmit: {
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
          Settled: () => undefined,
        },
        view: (popover) =>
          h.div.children(
            popover
              .portal(h.div)
              ?.children(
                PopoverPositioner(h, popover)
                  .onMount(Watch())
                  .children(PopoverPopup(h, popover).children("Remember the milk.")),
              ),
          ),
      }),
    ),
});
