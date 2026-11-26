// The state Combobox and Autocomplete share. One engine of @effect/ui-kit, its
// internal/combobox.ts, draws the parts of both, so both get the same attributes, but for the ones
// that follow a selection: an Autocomplete selects nothing, so it never has `data-placeholder` or
// `data-selected`. Each namespace extends the interfaces here for its own State types and spreads
// the readers into its own, on top of what every anchored popup shares in popup.ts.
import type * as Popup from "./popup.ts";
import type { Attributes } from "./styled.ts";

import {
  arrowState as placedArrowState,
  popupOpenState,
  positionerState as placedPositionerState,
  sides,
  transitionState,
} from "./popup.ts";
import { has, oneOfOrNull } from "./state.ts";

/** A part of the control: the input, the group around it and the trigger. */
export interface ControlState {
  /** True with `data-popup-open`: the `open` prop. */
  readonly popupOpen: boolean;
  /** True with `data-pressed`: the popup is open, as `popupOpen` says. */
  readonly pressed: boolean;
  /**
   * `data-popup-side`: the side of the control the popup is on while the popup shows, its exit
   * included, and `null` otherwise. For a look that joins the control to the popup, such as
   * square corners on that side.
   */
  readonly popupSide: (typeof sides)[number] | null;
  /**
   * True with `data-list-empty`: there is no item to draw, because the filter matches none or
   * `items` is empty.
   */
  readonly listEmpty: boolean;
  /** True with `data-disabled`: the `disabled` prop. */
  readonly disabled: boolean;
  /** True with `data-readonly`: the `readOnly` prop. */
  readonly readOnly: boolean;
}

/** A part of the control that also says whether a value is required: the input and the trigger. */
export interface RequiredControlState extends ControlState {
  /** True with `data-required`: the `required` prop. */
  readonly required: boolean;
}

/** The clear button's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ClearState {
  /**
   * True with `data-popup-open`: the `open` prop. A Tooltip's trigger part on the same button
   * writes the attribute too, for the tooltip, and @effect/ui-kit writes nothing else on the
   * clear button that follows `open`. So apply the clear part last,
   * `clear({ element: tooltip.trigger(h.button) })`: the other way round this follows the tooltip.
   * The tooltip's own `popupOpen` on that button then follows this popup, so style the button by
   * one of the two.
   */
  readonly popupOpen: boolean;
  /** True with `data-disabled`: the `disabled` prop. The button has the native `disabled`. */
  readonly disabled: boolean;
  /**
   * True with `data-visible`: there is something to clear. The button is drawn without it only
   * with `keepMounted`, so hide it by this flag then.
   */
  readonly visible: boolean;
}

/** The positioner's and the popup's state, read from the data attributes @effect/ui-kit writes on them. */
export interface PositionerState extends Popup.PositionerState, Popup.TransitionState {
  /**
   * True with `data-empty`: there is no item to draw. Hide the popup with it unless it shows the
   * `empty` part's message.
   */
  readonly empty: boolean;
}

/** The arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ArrowState extends Popup.ArrowState, Popup.TransitionState {}

/** The list's state, read from the data attribute @effect/ui-kit writes on it. */
export interface ListState {
  /** True with `data-empty`: there is no item to draw. */
  readonly empty: boolean;
}

/**
 * The state of a part of the control. `popupOpen` is read from `data-popup-open`: the input's
 * `aria-expanded` says whether the list can be navigated, which an inline list always can.
 */
export const controlState = (attributes: Attributes): ControlState => ({
  popupOpen: has(attributes, "data-popup-open"),
  pressed: has(attributes, "data-pressed"),
  popupSide: oneOfOrNull(attributes, "data-popup-side", sides),
  listEmpty: has(attributes, "data-list-empty"),
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
});

/** The input's state. */
export const inputState = (attributes: Attributes): RequiredControlState => ({
  ...controlState(attributes),
  required: has(attributes, "data-required"),
});

/**
 * The trigger's state. Its `aria-expanded` is the `open` prop, so `popupOpen` is read from it: a
 * Tooltip's trigger on the same button writes `data-popup-open` for the tooltip.
 */
export const triggerState = (attributes: Attributes): RequiredControlState => ({
  ...inputState(attributes),
  ...popupOpenState(attributes),
});

/**
 * The clear button's state. `popupOpen` is read from `data-popup-open`: the button has no
 * `aria-expanded`. A Tooltip's trigger stacked on it writes the same attribute, so the part
 * applied last says.
 */
export const clearState = (attributes: Attributes): ClearState => ({
  popupOpen: has(attributes, "data-popup-open"),
  disabled: has(attributes, "data-disabled"),
  visible: has(attributes, "data-visible"),
});

/** The list's state. */
export const listState = (attributes: Attributes): ListState => ({
  empty: has(attributes, "data-empty"),
});

/** The positioner's and the popup's state. */
export const positionerState = (attributes: Attributes): PositionerState => ({
  ...transitionState(attributes),
  ...placedPositionerState(attributes, sides),
  ...listState(attributes),
});

/** The arrow's state. */
export const arrowState = (attributes: Attributes): ArrowState => ({
  ...transitionState(attributes),
  ...placedArrowState(attributes, sides),
});
