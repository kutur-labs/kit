// Two files with one ContextMenu between them: each is an area that opens it. The browser tests
// mount it.

import { ContextMenu, MenuContent, MenuItem } from "@kutur-kit/ui/menu";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const files = ["notes.txt", "budget.csv"];

const rename = { value: "rename", label: "Rename" };

const Message = UiSchema.TaggedEnum({ Opened: {}, Closed: {} });

export const Files = Html.component({
  name: "Files",
  props: Schema.Struct({}),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ open: false }),
  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
  },
  view: (h, { open }) =>
    ContextMenu(h, {
      props: { open, items: [rename] },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Picked: () => undefined,
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (menu) =>
        h.div.children(
          files.map((file) => menu.trigger(h.div.attr("aria-label", file)).children(file)),
          MenuContent(h, menu).children(MenuItem(h, menu, rename).children(rename.label)),
        ),
    }),
});
