// Release notes in a ScrollArea, a request log that scrolls both ways, and ten thousand issues in
// a VirtualList. The render and browser tests mount it.

import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaViewport,
} from "@kutur-kit/effect-ui/scroll-area";
import {
  VirtualList,
  VirtualListItem,
  VirtualListList,
  VirtualListViewport,
} from "@kutur-kit/effect-ui/virtual-list";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./logs.css.ts";

export const notes = Array.from({ length: 12 }, (_, index) => `Version 2.${11 - index}: a change.`);

export const log = Array.from(
  { length: 14 },
  (_, index) =>
    `09:${String(index * 4).padStart(2, "0")}:12  GET /projects/spring/deployments/${index + 1}?include=logs,domains  200  ${12 + index * 3} ms`,
).join("\n");

/** How many issues the list holds, and the height of each row. */
export const issues = { count: 10_000, itemSize: 36 };

const Message = UiSchema.TaggedEnum({ Scrolled: { first: Schema.Int, last: Schema.Int } });

export const Logs = Html.component({
  name: "Logs",
  model: Schema.Struct({ shown: Schema.NullOr(Schema.String) }),
  message: Message,
}).make({
  init: () => ({ shown: null }),

  update: { Scrolled: ($, { first, last }) => $.evolve({ shown: `${first + 1} to ${last + 1}` }) },

  view: (h, model) =>
    Style.on(h, "main", s.page).children(
      ScrollArea(h, {
        key: "notes",
        view: (scrollArea) =>
          ScrollAreaRoot(h, scrollArea, { style: s.panel }).children(
            ScrollAreaViewport(h, scrollArea)
              .attrs({ role: "region", "aria-label": "Release notes" })
              .children(
                ScrollAreaContent(h, scrollArea, { style: s.notes }).children(
                  notes.map((note) => Style.on(h, "p", s.note).key(note).children(note)),
                ),
              ),
            ScrollAreaScrollbar(h, scrollArea),
          ),
      }),
      ScrollArea(h, {
        key: "log",
        view: (scrollArea) =>
          ScrollAreaRoot(h, scrollArea, { style: s.panel }).children(
            ScrollAreaViewport(h, scrollArea)
              .attrs({ role: "region", "aria-label": "Request log" })
              .children(
                ScrollAreaContent(h, scrollArea).children(Style.on(h, "pre", s.log).children(log)),
              ),
            ScrollAreaScrollbar(h, scrollArea),
            ScrollAreaScrollbar(h, scrollArea, { orientation: "horizontal" }),
            ScrollAreaCorner(h, scrollArea),
          ),
      }),
      VirtualList(h, {
        props: { count: issues.count, itemSize: issues.itemSize, measure: false },
        onEmit: ({ first, last }) => Message.Scrolled({ first, last }),
        view: (list) =>
          VirtualListViewport(h, list, { style: s.list })
            .attrs({ role: "region", "aria-label": "Issues" })
            .children(
              VirtualListList(h, list).children(
                list.items.map((index) =>
                  VirtualListItem(h, list, index).children(`Issue ${index + 1}`),
                ),
              ),
            ),
      }),
      h.output.children(model.shown ?? "Nothing measured"),
    ),
});
