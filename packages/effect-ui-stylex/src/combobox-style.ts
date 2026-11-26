import type * as Combo from "./internal/combobox.ts";
import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type * as Popup from "./internal/popup.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { Combobox, ComboboxTransitionStatus } from "@effect/ui-kit/Combobox";
import type * as Component from "@effect/ui/Component";

import {
  arrowState,
  clearState,
  controlState,
  inputState,
  listState,
  positionerState,
  triggerState,
} from "./internal/combobox.ts";
import { popoverBox } from "./internal/functional-styles.ts";
import { iconState, optionState, transitionState } from "./internal/popup.ts";
import { has } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./internal/styled.ts";

/** The input's state, read from the data attributes @effect/ui-kit writes on it. */
export interface InputState extends Combo.RequiredControlState {
  /** True with `data-disabled`: the `disabled` prop. The input has the native `disabled`. */
  readonly disabled: boolean;
}

/** The input group's state, read from the data attributes @effect/ui-kit writes on it. */
export interface InputGroupState extends Combo.ControlState {
  /** True with `data-placeholder`: nothing is selected. */
  readonly placeholder: boolean;
}

/** The trigger's state, read from the attributes @effect/ui-kit writes on it. */
export interface TriggerState extends Combo.RequiredControlState {
  /**
   * True with `data-popup-open`: the `open` prop. Read from the trigger's `aria-expanded`: a
   * Tooltip's trigger on the same button writes `data-popup-open` for the tooltip.
   */
  readonly popupOpen: boolean;
  /** True with `data-disabled`: the `disabled` prop. The button has the native `disabled`. */
  readonly disabled: boolean;
  /** True with `data-placeholder`: nothing is selected. */
  readonly placeholder: boolean;
}

/** The icon's state, read from the data attribute @effect/ui-kit writes on it. */
export interface IconState extends Popup.IconState {}

/** The clear button's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ClearState extends Combo.ClearState {
  /**
   * True with `data-visible`: a value is selected. The button is drawn without it only with
   * `keepMounted`, so hide it by this flag then.
   */
  readonly visible: boolean;
}

/** The value's state, read from the data attribute @effect/ui-kit writes on it. */
export interface ValueState {
  /** True with `data-placeholder`: nothing is selected, so it shows the `placeholder` prop. */
  readonly placeholder: boolean;
}

/** A chip's and its remove button's state, read from the data attribute @effect/ui-kit writes on them. */
export interface ChipState {
  /** True with `data-disabled`: the `disabled` prop. A remove button has the native `disabled`. */
  readonly disabled: boolean;
}

/** The backdrop's state, read from the data attributes @effect/ui-kit writes on it. */
export interface BackdropState extends Popup.TransitionState {}

/** The positioner's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PositionerState extends Combo.PositionerState {}

/** The popup's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PopupState extends Combo.PositionerState {}

/** The arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ArrowState extends Combo.ArrowState {}

/** The list's state, read from the data attribute @effect/ui-kit writes on it. */
export interface ListState extends Combo.ListState {}

/** An item's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ItemState extends Popup.OptionState {
  /**
   * True with `data-highlighted`: the item the pointer or the keyboard is on. Style it instead of
   * `:hover` and `:focus`: focus stays in the input.
   */
  readonly highlighted: boolean;
  /**
   * True with `data-disabled`: `disabled` in the item's entry of `items`. The item has
   * `aria-disabled`, not the native `disabled`, so `:disabled` does not match it.
   */
  readonly disabled: boolean;
}

/** Styles for each part of a Combobox. */
export interface Styles {
  /** The `<div>` around the input and its buttons, which the popup is placed against. */
  readonly inputGroup?: PartStyle<InputGroupState>;
  /**
   * The `<input>` the user types in. With `name`, `required` or `autoComplete`, @effect/ui-kit
   * draws it inside a `<span>` of its own with `display: contents`, beside a hidden form input,
   * so a selector for the group's children does not match it.
   */
  readonly input?: PartStyle<InputState>;
  /**
   * The `<button>` that opens and closes the popup. With `inputInPopup` it is the combobox
   * itself, shows the selected label in `value`, and is the element @effect/ui-kit draws inside
   * that `<span>`.
   */
  readonly trigger?: PartStyle<TriggerState>;
  /** The `<span>` inside the trigger that draws its mark, such as a chevron. */
  readonly icon?: PartStyle<IconState>;
  /**
   * The `<button>` that clears the text and the value. It is drawn only while a value is
   * selected, unless `keepMounted` is set.
   */
  readonly clear?: PartStyle<ClearState>;
  /**
   * The `<div>` around the chips and the input of a combobox with `multiple`. @effect/ui-kit
   * adds a visually hidden live region after its children.
   */
  readonly chips?: StatelessPart;
  /** The `<div>` of one selected value, inside `chips`. */
  readonly chip?: PartStyle<ChipState>;
  /** The `<button>` inside a chip that removes its value. */
  readonly chipRemove?: PartStyle<ChipState>;
  /** The `<div>` that names the input, the list and the popup. */
  readonly label?: StatelessPart;
  /**
   * The `<span>` inside the trigger of a combobox with `inputInPopup`. It shows the selected
   * label, or the `placeholder` prop, unless it has children of its own.
   */
  readonly value?: PartStyle<ValueState>;
  /**
   * The `<div>` under the positioner that covers the page, or the combobox's containing block
   * with `topLayer: false`. @effect/ui-kit places and sizes it inline, and this package resets
   * the border, padding, background and overflow the browser gives a popover. It lets presses
   * through while the popup is closed.
   */
  readonly backdrop?: PartStyle<BackdropState>;
  /**
   * The `<div>` that @effect/ui-kit places next to the input group, inline. It is a popover in
   * the top layer, so this package resets the border, padding, background and overflow the
   * browser gives one: style the popup instead. It has `--anchor-width`, `--anchor-height`,
   * `--available-width`, `--available-height` and `--transform-origin` for `var()` in the
   * popup's styles, which the browser measures. @effect/ui-kit adds a visually hidden close
   * button for screen readers after its children.
   */
  readonly positioner?: PartStyle<PositionerState>;
  /**
   * The `<div>` with the list. @effect/ui-kit waits for its transitions before it closes. Read
   * the positioner's custom properties here with `var()`, such as
   * `transformOrigin: "var(--transform-origin)"`.
   */
  readonly popup?: PartStyle<PopupState>;
  /**
   * The `<div>` that points at the input group, inside the popup. @effect/ui-kit sets
   * `position: absolute` on it inline, and `left` on the top and bottom sides or `top` on the
   * others, where the anchor is. Give it a size, make the popup its containing block with
   * `position: "relative"`, and set the inset across the popup's edge by `state.side`:
   * `bottom: "100%"` on the bottom side, `top: "100%"` on the top side, `right: "100%"` on the
   * right side and `left: "100%"` on the left side. A `left` or `top` of yours on the sides where
   * @effect/ui-kit writes it has no effect.
   */
  readonly arrow?: PartStyle<ArrowState>;
  /** The `<div>` around the items, with `role="listbox"`, or `role="grid"` with `grid`. */
  readonly list?: PartStyle<ListState>;
  /** The `<div>` around one row of items, with `grid`. */
  readonly row?: StatelessPart;
  /** The `<div>` of one option. Draw the combobox's `items`, which the filter has been through. */
  readonly item?: PartStyle<ItemState>;
  /**
   * The `<span>` inside an item that marks it as selected. It is drawn only while its item is
   * selected, unless `keepMounted` is set, and has no attribute that says which.
   */
  readonly itemIndicator?: StatelessPart;
  /** The `<div>` around the items of a group. */
  readonly group?: StatelessPart;
  /** The `<div>` that names a group, inside it. */
  readonly groupLabel?: StatelessPart;
  /** The `<div>` that draws a line between items. It always has `data-orientation="horizontal"`. */
  readonly separator?: StatelessPart;
  /**
   * The `<div>` whose children show while no item matches. It stays in the page as a live
   * region, without its children, while there are items.
   */
  readonly empty?: StatelessPart;
  /** The `<div>` that is a live region for a message of the app's, such as a count. */
  readonly status?: StatelessPart;
}

type Parts = Component.Headless.Parts<typeof Combobox>;

// Everything this module reads from @effect/ui-kit's Combobox, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder but the ones that take
// an options object, and the values of the enumerated attributes its states hold. `finalFocus`
// passes through unstyled.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{
      clear: WithOptions;
      chip: WithOptions<"value">;
      chipRemove: WithOptions<"value">;
      item: WithOptions<"value">;
      itemIndicator: WithOptions<"value">;
      group: WithOptions<"group">;
      groupLabel: WithOptions<"group">;
    }>
  >;
  Values: Readonly<Pick<PositionerState, "side" | "align" | "transitionStatus">>;
}>;

type Has = Readonly<{
  Parts: Parts;
  Values: Readonly<{
    side: Parts["side"];
    align: Parts["align"];
    transitionStatus: ComboboxTransitionStatus;
  }>;
}>;

const placeholderState = (attributes: Attributes): ValueState => ({
  placeholder: has(attributes, "data-placeholder"),
});

const inputGroupState = (attributes: Attributes): InputGroupState => ({
  ...controlState(attributes),
  ...placeholderState(attributes),
});

const triggerOf = (attributes: Attributes): TriggerState => ({
  ...triggerState(attributes),
  ...placeholderState(attributes),
});

const chipState = (attributes: Attributes): ChipState => ({
  disabled: has(attributes, "data-disabled"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Combobox", Before>;

/**
 * `Combobox` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `Combobox` in a view. Keep
 * `Combobox` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  combobox: Supported<"Combobox", Has, Reads, typeof Combobox>,
  ...layers: Layers<List>
) => {
  const inputGroup = slot(layers, inputGroupState, (styles: Styles) => styles.inputGroup);
  const input = slot(layers, inputState, (styles: Styles) => styles.input);
  const trigger = slot(layers, triggerOf, (styles: Styles) => styles.trigger);
  const icon = slot(layers, iconState, (styles: Styles) => styles.icon);
  const clear = slot(layers, clearState, (styles: Styles) => styles.clear);
  const chips = staticSlot(layers, (styles: Styles) => styles.chips);
  const chip = slot(layers, chipState, (styles: Styles) => styles.chip);
  const chipRemove = slot(layers, chipState, (styles: Styles) => styles.chipRemove);
  const label = staticSlot(layers, (styles: Styles) => styles.label);
  const value = slot(layers, placeholderState, (styles: Styles) => styles.value);

  // The backdrop and the positioner are manual popovers, so each starts from this package's reset
  // of the box the browser gives one.
  const backdrop = slot(layers, transitionState, (styles: Styles) => styles.backdrop, {
    before: popoverBox.reset,
  });

  const positioner = slot(layers, positionerState, (styles: Styles) => styles.positioner, {
    before: popoverBox.reset,
  });

  const popup = slot(layers, positionerState, (styles: Styles) => styles.popup);
  const arrow = slot(layers, arrowState, (styles: Styles) => styles.arrow);
  const list = slot(layers, listState, (styles: Styles) => styles.list);
  const row = staticSlot(layers, (styles: Styles) => styles.row);
  const item = slot(layers, optionState, (styles: Styles) => styles.item);
  const itemIndicator = staticSlot(layers, (styles: Styles) => styles.itemIndicator);
  const group = staticSlot(layers, (styles: Styles) => styles.group);
  const groupLabel = staticSlot(layers, (styles: Styles) => styles.groupLabel);
  const separator = staticSlot(layers, (styles: Styles) => styles.separator);
  const empty = staticSlot(layers, (styles: Styles) => styles.empty);
  const status = staticSlot(layers, (styles: Styles) => styles.status);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Combobox<Msg, RV, RF>>[0],
    options: Parameters<typeof Combobox<Msg, RV, RF>>[1],
  ): ReturnType<typeof Combobox<Msg, RV, RF>> =>
    combobox(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          inputGroup: (element) => parts.inputGroup(withClass(element, inputGroup)),
          input: (element) => parts.input(withClass(element, input)),
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          icon: (element) => parts.icon(withClass(element, icon)),
          clear: (part) => parts.clear({ ...part, element: withClass(part.element, clear) }),
          chips: (element) => parts.chips(withClass(element, chips)),
          chip: (part) => parts.chip({ ...part, element: withClass(part.element, chip) }),
          chipRemove: (part) =>
            parts.chipRemove({ ...part, element: withClass(part.element, chipRemove) }),
          label: (element) => parts.label(withClass(element, label)),
          value: (element) => parts.value(withClass(element, value)),
          backdrop: (element) => parts.backdrop(withClass(element, backdrop)),
          positioner: (element) => parts.positioner(withClass(element, positioner)),
          popup: (element) => parts.popup(withClass(element, popup)),
          arrow: (element) => parts.arrow(withClass(element, arrow)),
          list: (element) => parts.list(withClass(element, list)),
          row: (element) => parts.row(withClass(element, row)),
          item: (part) => parts.item({ ...part, element: withClass(part.element, item) }),
          itemIndicator: (part) =>
            parts.itemIndicator({ ...part, element: withClass(part.element, itemIndicator) }),
          group: (part) => parts.group({ ...part, element: withClass(part.element, group) }),
          groupLabel: (part) =>
            parts.groupLabel({ ...part, element: withClass(part.element, groupLabel) }),
          separator: (element) => parts.separator(withClass(element, separator)),
          empty: (element) => parts.empty(withClass(element, empty)),
          status: (element) => parts.status(withClass(element, status)),
        }),
    });
};
