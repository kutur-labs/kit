import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { VirtualList } from "@effect/ui-kit/VirtualList";
import type * as Component from "@effect/ui/Component";

import { virtualList as rules } from "./internal/functional-styles.ts";
import { numberOf } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./internal/styled.ts";

/** An item's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ItemState {
  /**
   * `data-index`: the item's position in the whole list, from 0, not among the items that are
   * rendered. Stripe rows with it, such as by `state.index % 2`: `:nth-child` counts only the
   * rendered ones, and shifts as the list scrolls.
   */
  readonly index: number;
}

/**
 * Styles for each part of a VirtualList. @effect/ui-kit writes no data attribute for whether the
 * list scrolls or is at an end: read `scrolling`, `atStart` and `atEnd` from the parts object in
 * the view and pick a class of your own with `sx`.
 */
export interface Styles {
  /**
   * The `<div>`, `<ul>` or `<ol>` that scrolls, where the list does not scroll with the page.
   * Give it a bounded height. This package sets `overflow: auto` on it, without which it grows
   * to the list's whole height and never scrolls.
   */
  readonly viewport?: StatelessPart;
  /** The `<table>`, or the element with `role="grid"` or `role="table"`, around a list of rows. */
  readonly table?: StatelessPart;
  /**
   * The `<div>`, `<ul>`, `<ol>` or `<tbody>` around the items. @effect/ui-kit writes its block
   * padding inline, which stands in for the items it leaves out, so it takes no padding: pad the
   * viewport or the items. It reads the layout off the rendered items, so a block, a flex column
   * and a grid with equal columns all work; space the items with `gap`. It also writes
   * `overflow-anchor: none` inline, since it holds the scroll position itself, and with
   * `layout: "absolute"` `position: relative`.
   */
  readonly list?: StatelessPart;
  /**
   * Each rendered item: a `<div>`, `<li>` or `<tr>`. @effect/ui-kit writes a top margin inline
   * on an item it keeps rendered apart from the others, so it takes no margin. Depending on the
   * props it writes more, and your values for these do not apply then: `block-size` and
   * `box-sizing` with `measure: false`, and `position`, `inset-inline`, `top` and `transform`
   * with `layout: "absolute"`.
   */
  readonly item?: PartStyle<ItemState>;
}

// Everything this module reads from @effect/ui-kit's VirtualList, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied.
type Reads = Readonly<{
  Parts: PartReads<Styles, Readonly<{ item: WithOptions<"index"> }>>;
}>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof VirtualList> }>;

const itemState = (attributes: Attributes): ItemState => ({
  index: numberOf(attributes, "data-index"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "VirtualList", Before>;

/**
 * `VirtualList` whose parts add their styles as one class on the builder they get. Call it once
 * at module scope and use the result as you would `VirtualList` in a view. Keep `VirtualList`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  virtualList: Supported<"VirtualList", Has, Reads, typeof VirtualList>,
  ...layers: Layers<List>
) => {
  const viewport = staticSlot(layers, (styles: Styles) => styles.viewport, {
    before: rules.viewport,
  });

  const table = staticSlot(layers, (styles: Styles) => styles.table);
  const list = staticSlot(layers, (styles: Styles) => styles.list);
  const item = slot(layers, itemState, (styles: Styles) => styles.item);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof VirtualList<Msg, RV, RF>>[0],
    options: Parameters<typeof VirtualList<Msg, RV, RF>>[1],
  ): ReturnType<typeof VirtualList<Msg, RV, RF>> =>
    virtualList(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          viewport: (element) => parts.viewport(withClass(element, viewport)),
          table: (element) => parts.table(withClass(element, table)),
          list: (element) => parts.list(withClass(element, list)),
          item: (part) => parts.item({ ...part, element: withClass(part.element, item) }),
        }),
    });
};
