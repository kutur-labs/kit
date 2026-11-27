// @effect/ui-kit's VirtualList, styled by the theme, with `restyle` and the `rows` layer.
import { VirtualList as UiVirtualList } from "@effect/ui-kit/VirtualList";
import { VirtualListStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, lineHeight, radius, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // Bounded, so the list scrolls; layer an own `blockSize` over it to change the height. Scrolling
  // to its end leaves the page still.
  viewport: {
    blockSize: "20rem",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.panel,
    backgroundColor: color.surface,
    color: color.text,
    overscrollBehavior: "contain",
  },
  // A <ul>'s own margin would show as a gap inside the viewport.
  list: { margin: 0, listStyleType: "none" },
  table: { inlineSize: "100%", borderCollapse: "collapse" },
  // One line of text, centred in the item's height without making the item a flex container,
  // which a <tr> could not be. Its height counts the hairline, so an `itemSize` is the whole row.
  row: {
    boxSizing: "border-box",
    alignContent: "center",
    overflow: "hidden",
    paddingInline: space.md,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.border,
    fontSize: fontSize.md,
    // Counts and ids keep one width from row to row, so they line up down the list.
    fontVariantNumeric: "tabular-nums",
    lineHeight: lineHeight.md,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

// A bordered panel 20rem high that scrolls, with a focus ring for browsers that let the keyboard
// focus a scroller. The items are the app's: they may be rows, cards in a grid or a table's rows.
const look = {
  viewport: [styles.viewport, base.focusRing],
  table: styles.table,
  list: styles.list,
} satisfies VirtualListStyle.Styles;

// `VirtualList`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiVirtualList<Msg, RV, RF>>[0],
  options: Parameters<typeof UiVirtualList<Msg, RV, RF>>[1],
) => ReturnType<typeof UiVirtualList<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<VirtualListStyle.Styles>>(
  ...layers: VirtualListStyle.Layers<List, [typeof look]>
): Call => VirtualListStyle.styled(UiVirtualList, look, ...layers);

/**
 * @effect/ui-kit's `VirtualList`, styled by the theme: call it in a view as you would
 * `VirtualList`, and keep `VirtualList` from `@effect/ui-kit` for what names the component. The
 * viewport is a bordered panel 20rem high; layer a `blockSize` on `viewport` for another height.
 * The items take no look unless you layer one, such as `VirtualList.rows`.
 */
export const VirtualList = themed(restyle, {
  /**
   * A layer for a list of text rows, as `VirtualList.restyle(VirtualList.rows)`: each item one
   * line, centred in the item's height over a hairline, and cut with an ellipsis where it is too
   * long. For `<div>` and `<li>` items.
   */
  rows: { item: styles.row } satisfies VirtualListStyle.Styles,
});
