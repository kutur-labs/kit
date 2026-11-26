import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type * as Popup from "./internal/popup.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { ContextMenu, ContextMenuParts } from "@effect/ui-kit/ContextMenu";
import type {
  Menu,
  MenuInstant,
  MenuProps,
  MenuTransitionStatus,
  MenuTrigger,
} from "@effect/ui-kit/Menu";
import type * as Component from "@effect/ui/Component";

import { popoverBox } from "./internal/functional-styles.ts";
import {
  arrowState,
  instantState,
  itemState,
  placedState,
  popupOpenState,
  positionerState,
  sides,
  transitionState,
  triggerState,
  viewportState,
} from "./internal/popup.ts";
import { has, oneOf } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-instant` on a menu. `State` takes its type from them, so
// it promises no value the readers below cannot return, and `Reads` holds them against the
// installed @effect/ui-kit's.
const instants = ["click", "dismiss", "trigger-change", "group"] as const;

// The values of a separator's `data-orientation`. A separator lies across its menu, so the first
// is the one a menu has by default, which is vertical.
const orientations = ["horizontal", "vertical"] as const;

/**
 * Why a change of a menu skips its transition: `"click"` for a menu opened or closed from the
 * keyboard, `"dismiss"` for Escape, `"trigger-change"` once the popup has moved to another
 * trigger, until it closes, and `"group"` for a menu of a `Menubar` that opened from another one
 * or closed for it.
 */
export type Instant = (typeof instants)[number];

/** A trigger's state, read from the attributes @effect/ui-kit writes on it. */
export interface TriggerState extends Popup.TriggerState {
  /**
   * True while the menu is open for this trigger, which then has `data-popup-open`. Of several
   * triggers, only the one that opened it, or the one `triggerId` names, has it. Read from the
   * trigger's `aria-expanded`: a Tooltip's trigger on the same button writes `data-popup-open`
   * for the tooltip.
   */
  readonly popupOpen: boolean;
  /** True with `data-pressed`: the menu is open for this trigger, however it opened. */
  readonly pressed: boolean;
  /**
   * True with `data-disabled`: the trigger's `disabled` option, the menu's `disabled` prop or a
   * disabled `Menubar`. The button has the native `disabled`.
   */
  readonly disabled: boolean;
}

/** A context trigger's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ContextTriggerState {
  /**
   * True with `data-popup-open`: the menu is open from this area. The area has no
   * `aria-expanded`, so this is read from the attribute itself. It is a `<div>`, which no
   * Tooltip's, Dialog's, Popover's or PreviewCard's trigger part takes, so none of them
   * overwrites it.
   */
  readonly popupOpen: boolean;
  /** True with `data-pressed`: the menu is open from this area. */
  readonly pressed: boolean;
}

/** A submenu trigger's state, read from the attributes @effect/ui-kit writes on it. */
export interface SubmenuTriggerState extends Popup.PopupOpenState {
  /**
   * True while the submenu is open, when its trigger has `data-popup-open`. Read from the
   * trigger's `aria-expanded`.
   */
  readonly popupOpen: boolean;
  /**
   * True with `data-disabled`. The parent menu's `item`, applied to the same element after this
   * part, writes the attribute again, so it follows the parent's item: `disabled` in the parent's
   * `items`, or a disabled parent menu. A submenu disabled by its own `disabled` prop alone does
   * not set it there.
   */
  readonly disabled: boolean;
}

/** The backdrop's state, read from the data attributes @effect/ui-kit writes on it. */
export interface BackdropState extends Popup.TransitionState {}

/** The positioner's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PositionerState
  extends Popup.PositionerState, Popup.TransitionState, Popup.InstantState<Instant> {}

/** The popup's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PopupState
  extends Popup.TransitionState, Popup.PlacedState, Popup.InstantState<Instant> {
  /** True with `data-nested`: the menu is a submenu, drawn inside another menu's popup. */
  readonly nested: boolean;
}

/** The arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ArrowState extends Popup.ArrowState, Popup.TransitionState {}

/** The viewport's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ViewportState extends Popup.ViewportState<Instant> {}

/** An item's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ItemState extends Popup.ItemState {
  /**
   * True with `data-highlighted`: the item the pointer or the keyboard is on, while the menu is
   * open. Style it instead of `:hover` and `:focus`: with a filter, focus stays in the input.
   */
  readonly highlighted: boolean;
  /**
   * True with `data-disabled`: `disabled` in the item's entry of `items`, or a disabled menu. The
   * item has `aria-disabled`, not the native `disabled`, so `:disabled` does not match it, and it
   * can still be highlighted.
   */
  readonly disabled: boolean;
}

/** A checkbox or radio item's state, read from the data attributes @effect/ui-kit writes on it. */
export interface CheckableItemState extends ItemState {
  /**
   * True with `data-checked`, false with `data-unchecked`: a checkbox item's `checked`, or a
   * radio item whose value is its radio group's.
   */
  readonly checked: boolean;
}

/** An item indicator's state, read from the data attributes @effect/ui-kit writes on it. */
export interface IndicatorState {
  /**
   * True with `data-checked`, false with `data-unchecked`: its item is checked. An indicator is
   * drawn unchecked only with `keepMounted`.
   */
  readonly checked: boolean;
  /** True with `data-disabled`: its item is disabled, or the menu is. */
  readonly disabled: boolean;
}

/** The state of a part that follows only whether the menu is disabled: `radioGroup` and `clear`. */
export interface DisabledState {
  /**
   * True with `data-disabled`: the menu's `disabled` prop, or for a submenu a disabled parent or
   * parent item, or a disabled `Menubar`.
   */
  readonly disabled: boolean;
}

/** A separator's state, read from the data attribute @effect/ui-kit writes on it. */
export interface SeparatorState {
  /**
   * `data-orientation`: the line the separator draws, which lies across the menu's own
   * `orientation`. `"horizontal"` in a vertical menu, which a menu is unless the prop says
   * otherwise.
   */
  readonly orientation: (typeof orientations)[number];
}

/** The filter input's state, read from the data attribute @effect/ui-kit writes on it. */
export interface InputState {
  /**
   * True with `data-highlighted`: the input has focus and no item is highlighted from the
   * keyboard.
   */
  readonly highlighted: boolean;
}

/** Styles for each part of a Menu, for a `MenuTrigger` and for a `ContextMenu`. */
export interface Styles {
  /**
   * A `<button>` that opens the menu, and closes it when pressed while it is open for it.
   * `styledTrigger` gives a `MenuTrigger` the same styles.
   */
  readonly trigger?: PartStyle<TriggerState>;
  /**
   * The `<div>` area that opens the menu at the pointer on a right click or a touch held still.
   * A `ContextMenu` has it as its `trigger`, which `styledContext` gives these styles.
   */
  readonly contextTrigger?: PartStyle<ContextTriggerState>;
  /**
   * The parent menu's item that opens this menu as a submenu: apply it to the builder the
   * parent's `item` then takes. The element gets both parts' styles, and the item's win property
   * by property.
   */
  readonly submenuTrigger?: PartStyle<SubmenuTriggerState>;
  /**
   * The `<div>` under the positioner that covers the page, or the menu's containing block with
   * `topLayer: false`. @effect/ui-kit places and sizes it inline, and this package resets the
   * border, padding, background and overflow the browser gives a popover. A submenu draws none.
   * It lets presses through while the menu is closed or open by hover.
   */
  readonly backdrop?: PartStyle<BackdropState>;
  /**
   * The `<div>` that @effect/ui-kit places next to the trigger, inline. It is a popover in the
   * top layer, so this package resets the border, padding, background and overflow the browser
   * gives one: style the popup instead. It has `--anchor-width`, `--anchor-height`,
   * `--available-width`, `--available-height` and `--transform-origin` for `var()` in the popup's
   * styles, which the browser measures, and with a `viewport` also `--positioner-width` and
   * `--positioner-height`.
   */
  readonly positioner?: PartStyle<PositionerState>;
  /**
   * The `<div>` with the menu's items. @effect/ui-kit waits for its transitions before it closes.
   * With a `viewport`, its `--popup-width` and `--popup-height` go from the old content's size to
   * the new one's while the menu moves to another trigger and are `auto` otherwise, and on the
   * top and left sides @effect/ui-kit then pins it inline, with `position: absolute`, to the
   * positioner's edge that faces the trigger. While the pointer crosses from this popup to a
   * submenu opened by hover, @effect/ui-kit sets `pointer-events: none` on it inline.
   */
  readonly popup?: PartStyle<PopupState>;
  /**
   * The `<div>` inside the popup that holds the items of a menu with a filter `input`, with
   * `role="menu"` in the popup's place.
   */
  readonly list?: StatelessPart;
  /**
   * The `<div>` that points at the trigger, inside the popup. @effect/ui-kit sets
   * `position: absolute` on it inline, and `left` on the top and bottom sides or `top` on the
   * others, where the trigger is. Give it a size, make the popup its containing block with
   * `position: "relative"`, and set the inset across the popup's edge by `state.side`:
   * `bottom: "100%"` on the bottom side, `top: "100%"` on the top side, `right: "100%"` on the
   * right side and `left: "100%"` on the left side. A `left` or `top` of yours on the sides where
   * @effect/ui-kit writes it has no effect.
   */
  readonly arrow?: PartStyle<ArrowState>;
  /**
   * The `<div>` around content that changes with the trigger, inside the popup. @effect/ui-kit
   * draws its children in a `<div data-current>` of its own and, while the menu moves to another
   * trigger, keeps the last content in a `<div data-previous>` before it. Neither is a part, so
   * no styles of this package reach them: @effect/ui-kit writes `data-starting-style` and
   * `data-ending-style` on them in the browser, and waits for their own transitions only.
   */
  readonly viewport?: PartStyle<ViewportState>;
  /**
   * A `<div>` that runs an action and closes the menu. While a filter leaves an item out,
   * @effect/ui-kit hides it with `hidden` and `display: none` inline, so a `display` of yours
   * applies to the items that show. The same holds for the three kinds of item below.
   */
  readonly item?: PartStyle<ItemState>;
  /** An `<a>` that is an item. */
  readonly linkItem?: PartStyle<ItemState>;
  /** A `<div>` that toggles a value and keeps the menu open. */
  readonly checkboxItem?: PartStyle<CheckableItemState>;
  /**
   * The `<span>` inside a checkbox item that marks it as checked. It is drawn only while its item
   * is checked, unless `keepMounted` is set.
   */
  readonly checkboxItemIndicator?: PartStyle<IndicatorState>;
  /** The `<div>` around radio items, which holds the checked value. */
  readonly radioGroup?: PartStyle<DisabledState>;
  /** A `<div>` that picks its radio group's value and keeps the menu open. */
  readonly radioItem?: PartStyle<CheckableItemState>;
  /**
   * The `<span>` inside a radio item that marks it as checked. It is drawn only while its item is
   * checked, unless `keepMounted` is set.
   */
  readonly radioItemIndicator?: PartStyle<IndicatorState>;
  /** The `<div>` around the items of a group. Hidden while a filter leaves none of them. */
  readonly group?: StatelessPart;
  /** The `<div>` that names a group, inside it. */
  readonly groupLabel?: StatelessPart;
  /** The `<div>` that draws a line between items. */
  readonly separator?: PartStyle<SeparatorState>;
  /** The `<input>` inside the popup that filters the items. It keeps focus while the menu is open. */
  readonly input?: PartStyle<InputState>;
  /** The `<button>` that empties the input. It is drawn only while the input has text. */
  readonly clear?: PartStyle<DisabledState>;
  /** The `<div>` shown while the filter matches no item, and not drawn otherwise. */
  readonly empty?: StatelessPart;
}

type MenuParts = Component.Headless.Parts<typeof Menu>;

// The parts a ContextMenu has of a Menu's under the same names. Its `trigger` is a Menu's
// `contextTrigger`.
type SharedPart =
  | "backdrop"
  | "positioner"
  | "popup"
  | "arrow"
  | "item"
  | "linkItem"
  | "checkboxItem"
  | "checkboxItemIndicator"
  | "radioGroup"
  | "radioItem"
  | "radioItemIndicator"
  | "group"
  | "groupLabel"
  | "separator";

// How the parts that take an options object are applied, by the keys they need beside `element`.
type Applied = Readonly<{
  trigger: WithOptions;
  item: WithOptions<"value">;
  linkItem: WithOptions<"value">;
  checkboxItem: WithOptions<"value" | "checked">;
  checkboxItemIndicator: WithOptions<"value">;
  radioGroup: WithOptions<"value">;
  radioItem: WithOptions<"value">;
  radioItemIndicator: WithOptions<"value">;
  group: WithOptions<"group">;
  groupLabel: WithOptions<"group">;
}>;

type Values = Readonly<
  Pick<PopupState, "side" | "align" | "instant" | "transitionStatus"> &
    Pick<SeparatorState, "orientation">
>;

type HasValues = Readonly<{
  side: MenuParts["side"];
  align: MenuParts["align"];
  instant: MenuInstant | null;
  transitionStatus: MenuTransitionStatus;
  orientation: NonNullable<MenuProps["orientation"]>;
}>;

// Everything this module reads from @effect/ui-kit's Menu, which `Supported` checks the installed
// one still has: the parts it wraps, each applied to one builder but the ones `Applied` names,
// and the values of the enumerated attributes its states hold. `finalFocus` passes through
// unstyled.
type Reads = Readonly<{ Parts: PartReads<Styles, Applied>; Values: Values }>;

type Has = Readonly<{ Parts: MenuParts; Values: HasValues }>;

// What this module reads from @effect/ui-kit's ContextMenu: the parts it shares with Menu, and
// its `trigger`, which is `contextTrigger` in `Styles`.
type ContextReads = Readonly<{
  Parts: PartReads<
    Pick<Styles, SharedPart> & Readonly<{ trigger?: Styles["contextTrigger"] }>,
    Omit<Applied, "trigger">
  >;
  Values: Values;
}>;

type ContextHas = Readonly<{ Parts: ContextMenuParts; Values: HasValues }>;

// What this module reads from @effect/ui-kit's MenuTrigger: the builder it hooks when the app
// passes none, and the option it passes the hooked builder as.
type TriggerReads = Readonly<{
  Helper: Readonly<{ button: object }>;
  Options: Readonly<{ element?: object | undefined }>;
}>;

type TriggerHas = Readonly<{
  Helper: Parameters<typeof MenuTrigger<never>>[0];
  Options: Parameters<typeof MenuTrigger<never>>[1];
}>;

const contextTriggerState = (attributes: Attributes): ContextTriggerState => ({
  popupOpen: has(attributes, "data-popup-open"),
  pressed: has(attributes, "data-pressed"),
});

const submenuTriggerState = (attributes: Attributes): SubmenuTriggerState => ({
  ...popupOpenState(attributes),
  disabled: has(attributes, "data-disabled"),
});

const positionerOf = (attributes: Attributes): PositionerState => ({
  ...transitionState(attributes),
  ...positionerState(attributes, sides),
  ...instantState(attributes, instants),
});

const popupState = (attributes: Attributes): PopupState => ({
  ...transitionState(attributes),
  ...placedState(attributes, sides),
  ...instantState(attributes, instants),
  nested: has(attributes, "data-nested"),
});

const arrowOf = (attributes: Attributes): ArrowState => ({
  ...transitionState(attributes),
  ...arrowState(attributes, sides),
});

const viewportOf = (attributes: Attributes): ViewportState => viewportState(attributes, instants);

const checkableItemState = (attributes: Attributes): CheckableItemState => ({
  ...itemState(attributes),
  checked: has(attributes, "data-checked"),
});

const indicatorState = (attributes: Attributes): IndicatorState => ({
  checked: has(attributes, "data-checked"),
  disabled: has(attributes, "data-disabled"),
});

const disabledState = (attributes: Attributes): DisabledState => ({
  disabled: has(attributes, "data-disabled"),
});

const separatorState = (attributes: Attributes): SeparatorState => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
});

const inputState = (attributes: Attributes): InputState => ({
  highlighted: has(attributes, "data-highlighted"),
});

// The slots of the parts a Menu and a ContextMenu both draw. The backdrop and the positioner are
// manual popovers, so each starts from this package's reset of the box the browser gives one.
const sharedSlots = (layers: ReadonlyArray<Styles>) => ({
  contextTrigger: slot(layers, contextTriggerState, (styles: Styles) => styles.contextTrigger),
  backdrop: slot(layers, transitionState, (styles: Styles) => styles.backdrop, {
    before: popoverBox.reset,
  }),
  positioner: slot(layers, positionerOf, (styles: Styles) => styles.positioner, {
    before: popoverBox.reset,
  }),
  popup: slot(layers, popupState, (styles: Styles) => styles.popup),
  arrow: slot(layers, arrowOf, (styles: Styles) => styles.arrow),
  item: slot(layers, itemState, (styles: Styles) => styles.item),
  linkItem: slot(layers, itemState, (styles: Styles) => styles.linkItem),
  checkboxItem: slot(layers, checkableItemState, (styles: Styles) => styles.checkboxItem),
  checkboxItemIndicator: slot(
    layers,
    indicatorState,
    (styles: Styles) => styles.checkboxItemIndicator,
  ),
  radioGroup: slot(layers, disabledState, (styles: Styles) => styles.radioGroup),
  radioItem: slot(layers, checkableItemState, (styles: Styles) => styles.radioItem),
  radioItemIndicator: slot(layers, indicatorState, (styles: Styles) => styles.radioItemIndicator),
  group: staticSlot(layers, (styles: Styles) => styles.group),
  groupLabel: staticSlot(layers, (styles: Styles) => styles.groupLabel),
  separator: slot(layers, separatorState, (styles: Styles) => styles.separator),
});

// Those parts, each with its slot's class on the builder it gets. Every option of a part passes
// through.
const sharedParts = (
  parts: Pick<MenuParts, SharedPart>,
  slots: ReturnType<typeof sharedSlots>,
): Pick<MenuParts, SharedPart> => ({
  backdrop: (element) => parts.backdrop(withClass(element, slots.backdrop)),
  positioner: (element) => parts.positioner(withClass(element, slots.positioner)),
  popup: (element) => parts.popup(withClass(element, slots.popup)),
  arrow: (element) => parts.arrow(withClass(element, slots.arrow)),
  item: (part) => parts.item({ ...part, element: withClass(part.element, slots.item) }),
  linkItem: (part) => parts.linkItem({ ...part, element: withClass(part.element, slots.linkItem) }),
  checkboxItem: (part) =>
    parts.checkboxItem({ ...part, element: withClass(part.element, slots.checkboxItem) }),
  checkboxItemIndicator: (part) =>
    parts.checkboxItemIndicator({
      ...part,
      element: withClass(part.element, slots.checkboxItemIndicator),
    }),
  radioGroup: (part) =>
    parts.radioGroup({ ...part, element: withClass(part.element, slots.radioGroup) }),
  radioItem: (part) =>
    parts.radioItem({ ...part, element: withClass(part.element, slots.radioItem) }),
  radioItemIndicator: (part) =>
    parts.radioItemIndicator({
      ...part,
      element: withClass(part.element, slots.radioItemIndicator),
    }),
  group: (part) => parts.group({ ...part, element: withClass(part.element, slots.group) }),
  groupLabel: (part) =>
    parts.groupLabel({ ...part, element: withClass(part.element, slots.groupLabel) }),
  separator: (element) => parts.separator(withClass(element, slots.separator)),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Menu", Before>;

/**
 * `Menu` whose parts add the styles for their state as one class on the builder they get. Call it
 * once at module scope and use the result as you would `Menu` in a view, for a submenu too. Keep
 * `Menu` itself for what names the component, such as `Story.parts`. Pass several styles objects
 * to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  menu: Supported<"Menu", Has, Reads, typeof Menu>,
  ...layers: Layers<List>
) => {
  const slots = sharedSlots(layers);
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const submenuTrigger = slot(
    layers,
    submenuTriggerState,
    (styles: Styles) => styles.submenuTrigger,
  );

  const list = staticSlot(layers, (styles: Styles) => styles.list);
  const viewport = slot(layers, viewportOf, (styles: Styles) => styles.viewport);
  const input = slot(layers, inputState, (styles: Styles) => styles.input);
  const clear = slot(layers, disabledState, (styles: Styles) => styles.clear);
  const empty = staticSlot(layers, (styles: Styles) => styles.empty);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Menu<Msg, RV, RF>>[0],
    options: Parameters<typeof Menu<Msg, RV, RF>>[1],
  ): ReturnType<typeof Menu<Msg, RV, RF>> =>
    menu(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          ...sharedParts(parts, slots),
          trigger: (part) => parts.trigger({ ...part, element: withClass(part.element, trigger) }),
          contextTrigger: (element) =>
            parts.contextTrigger(withClass(element, slots.contextTrigger)),
          submenuTrigger: (element) => parts.submenuTrigger(withClass(element, submenuTrigger)),
          list: (element) => parts.list(withClass(element, list)),
          viewport: (element) => parts.viewport(withClass(element, viewport)),
          input: (element) => parts.input(withClass(element, input)),
          clear: (element) => parts.clear(withClass(element, clear)),
          empty: (element) => parts.empty(withClass(element, empty)),
        }),
    });
};

/**
 * `MenuTrigger`, the button that opens a menu drawn somewhere else, with the styles of the
 * `trigger` part for its state as one class on the element it returns. Pass it the styles objects
 * you pass `styled`: it reads their `trigger` and nothing else, so the two triggers look alike.
 * Call it once at module scope and use the result as you would `MenuTrigger`. It takes
 * @effect/ui-kit's `MenuTrigger`, not a styled one.
 */
export const styledTrigger = <const List extends ReadonlyArray<Styles>>(
  menuTrigger: Supported<"MenuTrigger", TriggerHas, TriggerReads, typeof MenuTrigger>,
  ...layers: Layers<List>
) => {
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const call = <Msg, R = never>(
    h: Parameters<typeof MenuTrigger<Msg, R>>[0],
    options: Parameters<typeof MenuTrigger<Msg, R>>[1],
  ): ReturnType<typeof MenuTrigger<Msg, R>> =>
    menuTrigger(h, { ...options, element: withClass(options.element ?? h.button, trigger) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};

/**
 * `ContextMenu`, a menu that opens at the pointer, whose parts add the styles for their state as
 * one class on the builder they get. Pass it the styles objects you pass `styled`: its `trigger`
 * reads their `contextTrigger`, and every other part the key of its own name, so a context menu
 * looks like a menu. Call it once at module scope and use the result as you would `ContextMenu`.
 * It takes @effect/ui-kit's `ContextMenu`, not a styled one.
 */
export const styledContext = <const List extends ReadonlyArray<Styles>>(
  contextMenu: Supported<"ContextMenu", ContextHas, ContextReads, typeof ContextMenu>,
  ...layers: Layers<List>
) => {
  const slots = sharedSlots(layers);

  const call = <Msg, RV = never, RF = never>(
    h: Parameters<typeof ContextMenu<Msg, RV, RF>>[0],
    options: Parameters<typeof ContextMenu<Msg, RV, RF>>[1],
  ): ReturnType<typeof ContextMenu<Msg, RV, RF>> =>
    contextMenu(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          ...sharedParts(parts, slots),
          trigger: (element) => parts.trigger(withClass(element, slots.contextTrigger)),
        }),
    });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
