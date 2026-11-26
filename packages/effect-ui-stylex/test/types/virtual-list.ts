// The README's VirtualList, as an app writes it: compiles only while `VirtualListStyle.styled`
// keeps `VirtualList`'s call shape and each part's own, the item's options object included.
import { UiSchema } from "@effect/ui";
import { VirtualList } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { VirtualListStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  viewport: { height: 320 },
  list: { display: "grid", gap: 4 },
  row: { paddingInline: 12, height: 32 },
  striped: { backgroundColor: "whitesmoke" },
  busy: { opacity: 0.6 },
});

const Rows = VirtualListStyle.styled(VirtualList, {
  viewport: styles.viewport,
  list: styles.list,
  item: (state) => [styles.row, state.index % 2 === 1 && styles.striped],
});

const rows = Array.from({ length: 1000 }, (_, index) => ({
  id: `row-${index}`,
  label: `Row ${index}`,
}));

const LogMessage = UiSchema.TaggedEnum({ ReachedEnd: {} });

export const Log = Html.component({
  name: "Log",
  model: Schema.Struct({}),
  message: LogMessage,
}).make({
  init: () => ({}),
  update: { ReachedEnd: ($) => $.model },
  view: (h) =>
    Rows(h, {
      props: { count: rows.length, itemSize: 32 },
      onEmit: { Scrolled: ({ atEnd }) => (atEnd ? LogMessage.ReachedEnd() : undefined) },
      view: (virtualList) =>
        // The viewport takes the app's own class for what no data attribute says.
        virtualList.viewport(h.div.class(sx(virtualList.scrolling && styles.busy))).children(
          virtualList.list(h.ul).children(
            virtualList.items.map((index) =>
              // The result still chains.
              virtualList
                .item({ element: h.li.key(rows[index]?.id ?? ""), index })
                .attr("title", rows[index]?.label)
                .children(rows[index]?.label),
            ),
          ),
        ),
    }),
});

// The viewport is optional, and a table's rows are a list too.
export const Table = Html.component({
  name: "Table",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Rows(h, {
      props: { count: rows.length, itemSize: 32 },
      view: (virtualList) =>
        virtualList
          .table(h.table)
          .children(
            virtualList
              .list(h.tbody)
              .children(
                virtualList.items.map((index) =>
                  virtualList
                    .item({ element: h.tr.key(rows[index]?.id ?? ""), index })
                    .children(h.td(rows[index]?.label)),
                ),
              ),
          ),
    }),
});
