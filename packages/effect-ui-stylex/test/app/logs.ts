// Release notes in a ScrollArea, a request log that scrolls both ways, and ten thousand issues in
// a VirtualList. The render and browser tests mount it.

import { surface } from "@kutur-kit/effect-ui-stylex/looks";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaViewport,
} from "@kutur-kit/effect-ui-stylex/scroll-area";
import { font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import {
  VirtualList,
  VirtualListItem,
  VirtualListList,
  VirtualListViewport,
} from "@kutur-kit/effect-ui-stylex/virtual-list";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

export const notes = Array.from({ length: 12 }, (_, index) => `Version 2.${11 - index}: a change.`);

export const log = Array.from(
  { length: 14 },
  (_, index) =>
    `09:${String(index * 4).padStart(2, "0")}:12  GET /projects/spring/deployments/${index + 1}?include=logs,domains  200  ${12 + index * 3} ms`,
).join("\n");

/** How many issues the list holds, and the height of each row. */
export const issues = { count: 10_000, itemSize: 36 };

const s = stylex.create({
  page: { display: "grid", gap: space.x6, maxInlineSize: "24rem", paddingInline: space.x4 },
  panel: { blockSize: "10rem" },
  notes: { display: "grid", gap: space.x2, paddingBlock: space.x3, paddingInline: space.x4 },
  note: { margin: 0 },
  log: {
    margin: 0,
    paddingBlock: space.x3,
    paddingInline: space.x4,
    fontFamily: font.mono,
    fontSize: font.xs,
    whiteSpace: "pre",
  },
  list: { blockSize: "15rem" },
});

const Message = UiSchema.TaggedEnum({ Scrolled: { first: Schema.Int, last: Schema.Int } });

export const Logs = Html.component({
  name: "Logs",
  model: Schema.Struct({ shown: Schema.NullOr(Schema.String) }),
  message: Message,
}).make({
  init: () => ({ shown: null }),

  update: { Scrolled: ($, { first, last }) => $.evolve({ shown: `${first + 1} to ${last + 1}` }) },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      ScrollArea(h, {
        key: "notes",
        view: (scrollArea) =>
          ScrollAreaRoot(h, scrollArea, { style: [surface.card, s.panel] }).children(
            ScrollAreaViewport(h, scrollArea)
              .attrs({ role: "region", "aria-label": "Release notes" })
              .children(
                ScrollAreaContent(h, scrollArea, { style: s.notes }).children(
                  notes.map((note) => h.p.key(note).attrs(stylex.attrs(s.note)).children(note)),
                ),
              ),
            ScrollAreaScrollbar(h, scrollArea),
          ),
      }),
      ScrollArea(h, {
        key: "log",
        view: (scrollArea) =>
          ScrollAreaRoot(h, scrollArea, { style: [surface.card, s.panel] }).children(
            ScrollAreaViewport(h, scrollArea)
              .attrs({ role: "region", "aria-label": "Request log" })
              .children(
                ScrollAreaContent(h, scrollArea).children(
                  h.pre.attrs(stylex.attrs(s.log)).children(log),
                ),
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
