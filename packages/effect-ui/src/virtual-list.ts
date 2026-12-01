// VirtualList: the elements of @effect/ui-kit's VirtualList, drawn. Each takes the view's `h` and
// the parts `VirtualList` hands its view, applies its own part and returns the builder: a card
// that scrolls, and rows of one line parted by hairlines.

import type { VirtualList } from "@effect/ui-kit/VirtualList";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { focus } from "./looks.ts";
import { box, color, font, layers, radius, shadow, size } from "./tokens.stylex.ts";

export { VirtualList } from "@effect/ui-kit/VirtualList";

/** What `VirtualList`'s view gets: its parts, and its state as plain values. */
export type VirtualListParts = Component.Headless.Parts<typeof VirtualList>;

const s = stylex.create({
  // A card that scrolls, 20rem tall unless the caller sets a height: @effect/ui-kit renders the
  // items near what its viewport shows, and a viewport that does not scroll would grow to the
  // whole list. After `focus.ring`: the keyboard focuses it to scroll, and its edge is the card's,
  // under the ring. Forced colors drop shadows, so there an outline inside the box is the edge,
  // and the ring while focused. Scrolling to its end leaves the page still.
  viewport: {
    [layers.edge]: shadow.card,
    boxSizing: "border-box",
    blockSize: "20rem",
    overflow: "auto",
    overscrollBehavior: "contain",
    borderStyle: "none",
    borderRadius: { default: radius.card, "@supports (corner-shape: squircle)": radius.cardSmooth },
    cornerShape: radius.curve,
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "CanvasText", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
    backgroundColor: color.raised,
    color: color.fg,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // A list's marks and margins would show inside the card. @effect/ui-kit writes the list's block
  // padding, which stands in for the rows it does not render. It names the card's fill for the
  // focus rings of what its rows hold: the viewport's own ring lies on what is behind the card.
  list: {
    [layers.surface]: color.raised,
    margin: 0,
    paddingInline: 0,
    listStyleType: "none",
  },
  table: { inlineSize: "100%", borderCollapse: "collapse" },
  // One line, centred in the row's height without making the row a flex container, which a <tr>
  // cannot be, where a list's item starts its text. With `measure: false` @effect/ui-kit sizes
  // the row inline, its border box, so an `itemSize` counts the hairline. Counts and ids keep one
  // width from row to row.
  item: {
    alignContent: "center",
    overflow: "hidden",
    paddingInline: size.pad,
    borderColor: { default: color.border, "@media (forced-colors: active)": "GrayText" },
    borderStyle: "solid",
    borderWidth: 0,
    // oxlint-disable-next-line kit/effect-ui-look-level -- the row functions' `style` excludes borderWidth
    borderBlockEndWidth: { default: 1, ":last-child": 0 },
    fontVariantNumeric: "tabular-nums",
    fontWeight: font.text,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

/**
 * The `<div>` that scrolls: a card 20rem tall, which a `blockSize` in `style` changes. The keyboard
 * focuses it, so name it, as `role="region"` with `aria-label`.
 */
export const VirtualListViewport = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "viewport">,
  options: Styled<Not<"boxShadow">> = {},
) => virtualList.viewport(h.div.attrs(stylex.attrs(focus.ring, s.viewport, options.style)));

/** The `<table>` around the rows of a list drawn as a table's body. */
export const VirtualListTable = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "table">,
  options: Styled = {},
) => virtualList.table(h.table.attrs(stylex.attrs(s.table, options.style)));

// @effect/ui-kit writes the list's block padding inline.
type ListStyle = Styled<Not<"paddingBlock" | "paddingBlockStart" | "paddingBlockEnd">>;

// @effect/ui-kit places and sizes a row inline.
type RowStyle = Styled<
  Not<
    | "boxSizing"
    | "blockSize"
    | "height"
    | "marginBlock"
    | "marginBlockStart"
    | "position"
    | "insetInline"
    | "top"
    | "transform"
    | "borderWidth"
    | "borderBlockWidth"
  >
>;

/**
 * The `<ul>` around the rendered rows. @effect/ui-kit pads it for the rows it does not render, so
 * the scrollbar is the whole list's.
 */
export const VirtualListList = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "list">,
  options: ListStyle = {},
) => virtualList.list(h.ul.attrs(stylex.attrs(s.list, options.style)));

/** The `<tbody>` around the rendered rows of a list drawn in `VirtualListTable`. */
export const VirtualListTableBody = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "list">,
  options: ListStyle = {},
) => virtualList.list(h.tbody.attrs(stylex.attrs(s.list, options.style)));

/**
 * The `<li>` of the row at `index`, keyed by it: one line, cut with an ellipsis, over a hairline.
 * Its height is the list's `itemSize`.
 */
export const VirtualListItem = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "item">,
  index: number,
  options: RowStyle = {},
) =>
  virtualList.item({
    element: h.li.key(String(index)).attrs(stylex.attrs(s.item, options.style)),
    index,
  });

/** The `<tr>` of the row at `index` in `VirtualListTableBody`, as `VirtualListItem` draws a `<li>`. */
export const VirtualListTableRow = <Msg>(
  h: Html.H<Msg>,
  virtualList: Pick<VirtualListParts, "item">,
  index: number,
  options: RowStyle = {},
) =>
  virtualList.item({
    element: h.tr.key(String(index)).attrs(stylex.attrs(s.item, options.style)),
    index,
  });
