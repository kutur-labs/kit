// What an app's own code sees of the element that brings a popup's trigger into view: nothing. A
// scene of the app's component names no mount of the package's, and the popup's and the
// positioner's one `onMount` stay the app's.
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { Component, Mount, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { HtmlScene } from "effect/ui/html/testing";
import { Popover } from "effect/ui/kit";
import { Locator } from "effect/ui/testing";

import { PopoverPopup, PopoverPositioner } from "../src/components/popover.ts";

const Watch = Mount.make("Watch", {}, (_node: HTMLElement) => Effect.succeed(Component.noop));

const Message = UiSchema.TaggedEnum({ Pressed: {} });

const Note = Html.component({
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

it.effect("leaves a popup's mounts to the app, and none for its scene to account for", () =>
  Effect.gen(function* () {
    const scene = yield* HtmlScene.make(Note, {});
    const popup = Locator.text("Remember the milk.");

    scene.click("Note").expect(popup).toExist().mounted(Watch);
    // A step that removed a mount no step named would throw.
    scene.click("Note").expect(popup).toBeAbsent();
  }),
);
