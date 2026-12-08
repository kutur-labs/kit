// VirtualList: the elements of effect/ui/kit's VirtualList, drawn. Each takes the view's `h` and
// the parts `VirtualList` hands its view, applies its own part and returns the element: a card
// that scrolls, and rows of one line parted by hairlines.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiVirtualList from "effect/ui/kit/VirtualList";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { item, list, table, viewport } from "./virtual-list.css.ts";

export { VirtualList } from "effect/ui/kit/VirtualList";

/** What `VirtualList`'s view gets: its parts, and its state as plain values. */
export type VirtualListParts = Component.Headless.Parts<typeof UiVirtualList.VirtualList>;

/**
 * The `<div>` that scrolls: a card 20rem tall, which a `blockSize` in `style` changes. The keyboard
 * focuses it, so name it, as `role="region"` with `aria-label`.
 */
export const VirtualListViewport = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "viewport">,
  options: Recipe.Options<typeof viewport> = {},
) => Style.on(h, "div", viewport, { override: options.style, part: virtualList.viewport });

/** The `<table>` around the rows of a list drawn as a table's body. */
export const VirtualListTable = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "table">,
  options: Recipe.Options<typeof table> = {},
) => Style.on(h, "table", table, { override: options.style, part: virtualList.table });

/**
 * The `<ul>` around the rendered rows. effect/ui/kit pads it for the rows it does not render, so
 * the scrollbar is the whole list's.
 */
export const VirtualListList = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "list">,
  options: Recipe.Options<typeof list> = {},
) => Style.on(h, "ul", list, { override: options.style, part: virtualList.list });

/** The `<tbody>` around the rendered rows of a list drawn in `VirtualListTable`. */
export const VirtualListTableBody = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "list">,
  options: Recipe.Options<typeof list> = {},
) => Style.on(h, "tbody", list, { override: options.style, part: virtualList.list });

/**
 * The `<li>` of the row at `index`, keyed by it: one line, cut with an ellipsis, over a hairline.
 * Its height is the list's `itemSize`.
 */
export const VirtualListItem = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "item">,
  index: number,
  options: Recipe.Options<typeof item> = {},
) =>
  Style.on(h, "li", item, {
    override: options.style,
    part: (element) => virtualList.item({ element, index }),
  }).key(String(index));

/** The `<tr>` of the row at `index` in `VirtualListTableBody`, as `VirtualListItem` draws a `<li>`. */
export const VirtualListTableRow = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "item">,
  index: number,
  options: Recipe.Options<typeof item> = {},
) =>
  Style.on(h, "tr", item, {
    override: options.style,
    part: (element) => virtualList.item({ element, index }),
  }).key(String(index));
