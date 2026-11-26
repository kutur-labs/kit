import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type * as Popup from "./internal/popup.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { Select, SelectProps, SelectTransitionStatus } from "@effect/ui-kit/Select";
import type * as Component from "@effect/ui/Component";

import { popoverBox } from "./internal/functional-styles.ts";
import {
  arrowState,
  iconState,
  optionState,
  placedState,
  positionerState,
  sides,
  transitionState,
  triggerState,
} from "./internal/popup.ts";
import { has, oneOf, oneOfOrNull } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-side` on a select: the sides of `Positioning`, and
// `"none"` while the popup is laid over the trigger. `State` takes its type from them, and
// `Reads` holds them against the installed @effect/ui-kit's.
const selectSides = [...sides, "none"] as const;

// The values of a scroll arrow's `data-direction`. Each arrow part writes its own, so the first
// is read only for a value this list lacks.
const directions = ["up", "down"] as const;

/**
 * Where a select's popup is against its trigger: a side of it, or `"none"` while the popup is laid
 * over the trigger with the selected item on the trigger's text, as it is by default.
 */
export type Side = (typeof selectSides)[number];

/** The trigger's state, read from the attributes @effect/ui-kit writes on it. */
export interface TriggerState extends Popup.TriggerState {
  /**
   * `data-popup-side`: the side of the trigger the popup would be placed on, while the popup
   * shows, through its exit, and `null` otherwise. Never `"none"`: it names a side also while the
   * popup is laid over the trigger.
   */
  readonly popupSide: (typeof sides)[number] | null;
  /** True with `data-readonly`: the `readOnly` prop. */
  readonly readOnly: boolean;
  /** True with `data-required`: the `required` prop. */
  readonly required: boolean;
  /** True with `data-placeholder`: nothing is selected, so the value shows the placeholder. */
  readonly placeholder: boolean;
}

/** The value's state, read from the data attribute @effect/ui-kit writes on it. */
export interface ValueState {
  /** True with `data-placeholder`: nothing is selected, so the text is the `placeholder` prop. */
  readonly placeholder: boolean;
}

/** The icon's state, read from the data attribute @effect/ui-kit writes on it. */
export interface IconState extends Popup.IconState {}

/** The backdrop's state, read from the data attributes @effect/ui-kit writes on it. */
export interface BackdropState extends Popup.TransitionState {}

/** The positioner's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PositionerState extends Popup.PositionerState<Side>, Popup.TransitionState {}

/** The popup's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PopupState extends Popup.TransitionState, Popup.PlacedState<Side> {}

/** The arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ArrowState extends Popup.ArrowState, Popup.TransitionState {}

/** An item's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ItemState extends Popup.OptionState {}

/** A scroll arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ScrollArrowState {
  /** `data-direction`: `"up"` on `scrollUpArrow` and `"down"` on `scrollDownArrow`. */
  readonly direction: (typeof directions)[number];
  /** `data-side`: the side the popup is on, or `"none"` while it is laid over the trigger. */
  readonly side: Side;
  /**
   * True with `data-visible`: the list can scroll further this way. False on an arrow that only
   * `keepMounted` keeps drawn, and for a select opened by touch.
   */
  readonly visible: boolean;
}

/** Styles for each part of a Select. */
export interface Styles {
  /** The `<div>` that names the trigger. A click on it focuses the trigger. */
  readonly label?: StatelessPart;
  /**
   * The `<button>` that opens the popup. With `name`, `required` or `autoComplete`,
   * @effect/ui-kit wraps it in a `<span style="display:contents">` of its own that also holds a
   * hidden input, so the button is then no direct child of the element you put it in.
   */
  readonly trigger?: PartStyle<TriggerState>;
  /** The `<span>` inside the trigger with the selected label, or the placeholder. */
  readonly value?: PartStyle<ValueState>;
  /** The `<span>` inside the trigger for a mark such as a chevron. */
  readonly icon?: PartStyle<IconState>;
  /**
   * The `<div>` that covers the page behind the popup, which @effect/ui-kit positions inline. It
   * is a manual popover in the top layer, and this package resets the box the browser gives one.
   */
  readonly backdrop?: PartStyle<BackdropState>;
  /**
   * The `<div>` that @effect/ui-kit places, inline: next to the trigger, or over it while
   * `state.side` is `"none"`. It is a manual popover in the top layer, and this package resets
   * the box the browser gives one. Over the trigger, @effect/ui-kit also sets its `height` and
   * `max-height` in the browser, reads its `minHeight`, 100px when unset, as the least room the
   * popup accepts before it is placed next to the trigger instead, and keeps its `marginTop` and
   * `marginBottom`, 10px each when unset, from the top and bottom of the viewport. Next to the
   * trigger, a margin of yours has no effect. It has `--anchor-width`, `--anchor-height`,
   * `--available-width` and `--available-height` for `var()` in the popup's styles, which the
   * browser measures.
   */
  readonly positioner?: PartStyle<PositionerState>;
  /**
   * The `<div>` with the items. @effect/ui-kit waits for its transitions before it closes, and
   * sets its `--transform-origin`. Next to the trigger, make it scroll yourself, such as with
   * `maxHeight: "var(--available-height)"` and `overflowY: "auto"`. Laid over the trigger without
   * a `list`, @effect/ui-kit makes it the scroller inline, with `position`, `max-height`,
   * `overflow-x`, `overflow-y` and `scrollbar-width`, and sets its `height` in the browser: a
   * value of yours for those has no effect there. A `maxHeight` in pixels still caps how far
   * the popup grows when it has a `list`.
   */
  readonly popup?: PartStyle<PopupState>;
  /**
   * The `<div>` inside the popup around the items, for a popup that holds more than items, such
   * as the scroll arrows. Laid over the trigger, @effect/ui-kit makes it the scroller inline, as
   * it does the popup without a list.
   */
  readonly list?: StatelessPart;
  /**
   * The `<div>` that points at the trigger, inside the popup. It is not drawn while the popup is
   * laid over the trigger. @effect/ui-kit sets `position: absolute` on it inline, and `left` on
   * the top and bottom sides or `top` on the others, where the trigger is. Give it a size, make
   * the popup its containing block with `position: "relative"`, and set the inset across the
   * popup's edge by `state.side`: `bottom: "100%"` on the bottom side, `top: "100%"` on the top
   * side, `right: "100%"` on the right side and `left: "100%"` on the left side. A `left` or
   * `top` of yours on the sides where @effect/ui-kit writes it has no effect.
   */
  readonly arrow?: PartStyle<ArrowState>;
  /** The `<div>` of one option. */
  readonly item?: PartStyle<ItemState>;
  /** The `<div>` inside an item with its label, which @effect/ui-kit lines up with the value. */
  readonly itemText?: StatelessPart;
  /**
   * The `<span>` inside an item for a mark such as a check. It is drawn while the item is
   * selected, or always with `keepMounted`.
   */
  readonly itemIndicator?: StatelessPart;
  /** The `<div>` around the items of a group. */
  readonly group?: StatelessPart;
  /** The `<div>` inside a group that names it. */
  readonly groupLabel?: StatelessPart;
  /** The `<div>` between items. It always has `data-orientation="horizontal"`. */
  readonly separator?: StatelessPart;
  /**
   * The `<div>` inside the popup, over the list's top edge, that scrolls the list up while the
   * pointer is on it. @effect/ui-kit sets `position: absolute` on it inline: set its insets, and
   * make the popup its containing block. It is drawn while the list can scroll up, or always with
   * `keepMounted`.
   */
  readonly scrollUpArrow?: PartStyle<ScrollArrowState>;
  /** The same, over the list's bottom edge, for scrolling down. */
  readonly scrollDownArrow?: PartStyle<ScrollArrowState>;
}

// Everything this module reads from @effect/ui-kit's Select, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder unless listed here
// with the keys of its options object, and the values of the enumerated attributes its states
// hold. `finalFocus` passes through unstyled.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{
      item: WithOptions<"value">;
      itemIndicator: WithOptions<"value">;
      group: WithOptions<"group">;
      groupLabel: WithOptions<"group">;
      scrollUpArrow: WithOptions;
      scrollDownArrow: WithOptions;
    }>
  >;
  Values: Readonly<Pick<PositionerState, "side" | "align" | "transitionStatus">>;
}>;

// @effect/ui-kit types a select's `side` as a string: the values are the `side` prop's, and the
// `"none"` its view writes, which test/drift/select.test.ts holds this list against.
type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Select>;
  Values: Readonly<{
    side: NonNullable<SelectProps["side"]> | "none";
    align: NonNullable<SelectProps["align"]>;
    transitionStatus: SelectTransitionStatus;
  }>;
}>;

const triggerOf = (attributes: Attributes): TriggerState => ({
  ...triggerState(attributes),
  popupSide: oneOfOrNull(attributes, "data-popup-side", sides),
  readOnly: has(attributes, "data-readonly"),
  required: has(attributes, "data-required"),
  placeholder: has(attributes, "data-placeholder"),
});

const valueState = (attributes: Attributes): ValueState => ({
  placeholder: has(attributes, "data-placeholder"),
});

const positionerOf = (attributes: Attributes): PositionerState => ({
  ...transitionState(attributes),
  ...positionerState(attributes, selectSides),
});

const popupState = (attributes: Attributes): PopupState => ({
  ...transitionState(attributes),
  ...placedState(attributes, selectSides),
});

// The arrow is not drawn while the side is `"none"`.
const arrowOf = (attributes: Attributes): ArrowState => ({
  ...transitionState(attributes),
  ...arrowState(attributes, sides),
});

const scrollArrowState = (attributes: Attributes): ScrollArrowState => ({
  direction: oneOf(attributes, "data-direction", directions),
  side: oneOf(attributes, "data-side", selectSides),
  visible: has(attributes, "data-visible"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Select", Before>;

/**
 * `Select` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Select` in a view. Keep `Select`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  select: Supported<"Select", Has, Reads, typeof Select>,
  ...layers: Layers<List>
) => {
  const label = staticSlot(layers, (styles: Styles) => styles.label);
  const trigger = slot(layers, triggerOf, (styles: Styles) => styles.trigger);
  const value = slot(layers, valueState, (styles: Styles) => styles.value);
  const icon = slot(layers, iconState, (styles: Styles) => styles.icon);

  const backdrop = slot(layers, transitionState, (styles: Styles) => styles.backdrop, {
    before: popoverBox.reset,
  });

  const positioner = slot(layers, positionerOf, (styles: Styles) => styles.positioner, {
    before: popoverBox.reset,
  });

  const popup = slot(layers, popupState, (styles: Styles) => styles.popup);
  const list = staticSlot(layers, (styles: Styles) => styles.list);
  const arrow = slot(layers, arrowOf, (styles: Styles) => styles.arrow);
  const item = slot(layers, optionState, (styles: Styles) => styles.item);
  const itemText = staticSlot(layers, (styles: Styles) => styles.itemText);
  const itemIndicator = staticSlot(layers, (styles: Styles) => styles.itemIndicator);
  const group = staticSlot(layers, (styles: Styles) => styles.group);
  const groupLabel = staticSlot(layers, (styles: Styles) => styles.groupLabel);
  const separator = staticSlot(layers, (styles: Styles) => styles.separator);
  const scrollUpArrow = slot(layers, scrollArrowState, (styles: Styles) => styles.scrollUpArrow);

  const scrollDownArrow = slot(
    layers,
    scrollArrowState,
    (styles: Styles) => styles.scrollDownArrow,
  );

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Select<Msg, RV, RF>>[0],
    options: Parameters<typeof Select<Msg, RV, RF>>[1],
  ): ReturnType<typeof Select<Msg, RV, RF>> =>
    select(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          label: (element) => parts.label(withClass(element, label)),
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          value: (element) => parts.value(withClass(element, value)),
          icon: (element) => parts.icon(withClass(element, icon)),
          backdrop: (element) => parts.backdrop(withClass(element, backdrop)),
          positioner: (element) => parts.positioner(withClass(element, positioner)),
          popup: (element) => parts.popup(withClass(element, popup)),
          list: (element) => parts.list(withClass(element, list)),
          arrow: (element) => parts.arrow(withClass(element, arrow)),
          item: (part) => parts.item({ ...part, element: withClass(part.element, item) }),
          itemText: (element) => parts.itemText(withClass(element, itemText)),
          itemIndicator: (part) =>
            parts.itemIndicator({ ...part, element: withClass(part.element, itemIndicator) }),
          group: (part) => parts.group({ ...part, element: withClass(part.element, group) }),
          groupLabel: (part) =>
            parts.groupLabel({ ...part, element: withClass(part.element, groupLabel) }),
          separator: (element) => parts.separator(withClass(element, separator)),
          scrollUpArrow: (part) =>
            parts.scrollUpArrow({ ...part, element: withClass(part.element, scrollUpArrow) }),
          scrollDownArrow: (part) =>
            parts.scrollDownArrow({ ...part, element: withClass(part.element, scrollDownArrow) }),
        }),
    });
};
