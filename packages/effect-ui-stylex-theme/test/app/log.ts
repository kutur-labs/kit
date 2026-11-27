// A page with the theme's ScrollArea and VirtualList, which the browser tests mount and audit.
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { ScrollArea } from "@kutur-kit/effect-ui-stylex-theme/scroll-area";
import {
  color,
  fontSize,
  lineHeight,
  radius,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { VirtualList } from "@kutur-kit/effect-ui-stylex-theme/virtual-list";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    display: "grid",
    gap: space.xl,
    maxInlineSize: "20rem",
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // The root's size and edge are the app's; the viewport fills it.
  notes: {
    blockSize: "8rem",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.control,
  },
  text: { inlineSize: "30rem", margin: 0, padding: space.md },
  // The list part takes no padding, so the page resets a <ul>'s own on the element.
  flush: { paddingInlineStart: 0 },
});

const Rows = VirtualList.restyle(VirtualList.rows);

const rows = Array.from({ length: 500 }, (_, index) => `Request ${index + 1}`);

const itemSize = 32;

export const Log = Html.component({
  name: "Log",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.class(sx(styles.page)).children(
      ScrollArea(h, {
        view: (scrollArea) =>
          scrollArea.root(h.div.class(sx(styles.notes))).children(
            scrollArea.viewport(h.div.attr("aria-label", "Release notes")).children(
              scrollArea.content(h.div).children(
                Array.from({ length: 6 }, (_, index) =>
                  h.p
                    .key(String(index))
                    .class(sx(styles.text))
                    .children(`Note ${index + 1}: the list keeps its place while rows load.`),
                ),
              ),
            ),
            scrollArea.scrollbar({ element: h.div, thumb: h.div }),
            scrollArea.scrollbar({ element: h.div, thumb: h.div, orientation: "horizontal" }),
            scrollArea.corner(h.div),
          ),
      }),
      Rows(h, {
        props: { count: rows.length, itemSize, measure: false },
        view: (virtualList) =>
          virtualList
            .viewport(h.div.attr("aria-label", "Requests").attr("tabindex", "0"))
            .children(
              virtualList
                .list(h.ul.class(sx(styles.flush)))
                .children(
                  virtualList.items.map((index) =>
                    virtualList
                      .item({ element: h.li.key(String(index)), index })
                      .children(rows[index]),
                  ),
                ),
            ),
      }),
    ),
});
