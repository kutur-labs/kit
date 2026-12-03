// VirtualList: a long list that draws only the rows near what it shows. `list.items` holds the
// indexes to draw, and every row is `itemSize` tall.

import type { Html } from "effect/ui/html";

import {
  VirtualList,
  VirtualListItem,
  VirtualListList,
  VirtualListViewport,
} from "@kutur-kit/effect-ui-stylex/virtual-list";

export const Issues = <Msg>(h: Html.H<Msg>, count: number) =>
  VirtualList(h, {
    props: { count, itemSize: 36, measure: false },
    onEmit: () => undefined,
    view: (list) =>
      VirtualListViewport(h, list)
        .attrs({ role: "region", "aria-label": "Issues" })
        .children(
          VirtualListList(h, list).children(
            list.items.map((index) =>
              VirtualListItem(h, list, index).children(`Issue ${index + 1}`),
            ),
          ),
        ),
  });
