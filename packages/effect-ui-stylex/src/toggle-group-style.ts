import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { ToggleGroup, ToggleGroupOrientation } from "@effect/ui-kit/ToggleGroup";
import type * as Component from "@effect/ui/Component";

import { has, oneOf } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-orientation`, its default first. `RootState` takes its
// type from them, so it promises no value the reader below cannot return, and `Reads` holds them
// against the installed @effect/ui-kit's.
const orientations = ["horizontal", "vertical"] as const;

/** The root's state, read from the data attributes @effect/ui-kit writes on it. */
export interface RootState {
  /** `data-orientation`: the `orientation` prop, `"horizontal"` unless set. */
  readonly orientation: (typeof orientations)[number];
  /**
   * True with `data-disabled`: the group's `disabled` prop is set, or that of a Toolbar the group
   * is drawn in.
   */
  readonly disabled: boolean;
  /** True with `data-multiple`: the `multiple` prop, which lets several items be pressed. */
  readonly multiple: boolean;
}

/** An item's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ItemState {
  /** True with `data-pressed`: the `value` prop holds the item's value. */
  readonly pressed: boolean;
  /**
   * True with `data-disabled`: the item's entry in `items` or the group is disabled. The item
   * then has the native `disabled`, so `:disabled` matches it too. As a Toolbar's button,
   * `toolbar.button({ element: toggleGroup.item({ element, value }), value })`, the element has
   * the toolbar item's state, written over the group's: disable it in the toolbar's `items`.
   * It then stays focusable and has `aria-disabled` instead, unless its toolbar entry says
   * otherwise.
   */
  readonly disabled: boolean;
}

/** Styles for each part of a ToggleGroup. */
export interface Styles {
  /** The `<div role="group">` around the items. */
  readonly root?: PartStyle<RootState>;
  /** Each item: a `<button>` with `aria-pressed`. Style focus with `':focus-visible'`. */
  readonly item?: PartStyle<ItemState>;
}

// Everything this module reads from @effect/ui-kit's ToggleGroup, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied, and the values of the
// orientation the root's state holds.
type Reads = Readonly<{
  Parts: PartReads<Styles, Readonly<{ item: WithOptions<"value"> }>>;
  Values: Readonly<Pick<RootState, "orientation">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof ToggleGroup>;
  Values: Readonly<{ orientation: ToggleGroupOrientation }>;
}>;

const rootState = (attributes: Attributes): RootState => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
  disabled: has(attributes, "data-disabled"),
  multiple: has(attributes, "data-multiple"),
});

const itemState = (attributes: Attributes): ItemState => ({
  pressed: has(attributes, "data-pressed"),
  disabled: has(attributes, "data-disabled"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "ToggleGroup", Before>;

/**
 * `ToggleGroup` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `ToggleGroup` in a view. Keep
 * `ToggleGroup` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  toggleGroup: Supported<"ToggleGroup", Has, Reads, typeof ToggleGroup>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, rootState, (styles: Styles) => styles.root);
  const item = slot(layers, itemState, (styles: Styles) => styles.item);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof ToggleGroup<Msg, RV, RF>>[0],
    options: Parameters<typeof ToggleGroup<Msg, RV, RF>>[1],
  ): ReturnType<typeof ToggleGroup<Msg, RV, RF>> =>
    toggleGroup(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          item: (part) => parts.item({ ...part, element: withClass(part.element, item) }),
        }),
    });
};
