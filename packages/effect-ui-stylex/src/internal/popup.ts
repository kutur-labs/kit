// The state @effect/ui-kit's anchored popups share. Popover, PreviewCard, Tooltip, Menu, Select,
// Combobox, Autocomplete and DatePicker place a popup against an anchor with Positioning, and each
// writes a subset of the same attributes on its trigger, positioner, popup, arrow, viewport and
// items. A module extends the interfaces here for its own State types and spreads the readers into
// its own, so each attribute is read, named and documented once. Check in the component's source
// which of them each part gets: no two components agree on all of them. Redeclare a field, with
// its own TSDoc, where the component gives it a narrower meaning.
import type { Attributes } from "./styled.ts";

import {
  has,
  isTrue,
  oneOf,
  oneOfOrNull,
  transitionStatusOf,
  type TransitionStatus,
} from "./state.ts";

/**
 * The values of `data-side`, as `Positioning.Side` lists them. A placed part always has the
 * attribute, so the first is read only for a value this list lacks. Select adds `"none"`, for a
 * popup laid over its trigger: pass a list of the module's own to the readers below.
 */
export const sides = ["bottom", "top", "left", "right", "inline-start", "inline-end"] as const;

/** The values of `data-align`, as `Positioning.Align` lists them. */
export const aligns = ["center", "start", "end"] as const;

// What a reader takes for the values of an enumerated attribute, as `oneOf` does.
type Values = readonly [string, ...ReadonlyArray<string>];

/** A part that follows whether the popup is open. */
export interface OpenState {
  /** True with `data-open`, false with `data-closed`: the `open` prop, not whether it still shows. */
  readonly open: boolean;
}

/** A part that also follows the popup's open and close transition. */
export interface TransitionState extends OpenState {
  /**
   * `"starting"` with `data-starting-style`, for the first frame after the popup opens, and
   * `"ending"` with `data-ending-style`, while it closes. Put `transition*` on the base style and
   * the hidden look on both.
   */
  readonly transitionStatus: TransitionStatus;
}

/** A part that follows where the popup ended up against its anchor. */
export interface PlacedState<Side extends string = (typeof sides)[number]> {
  /**
   * `data-side`: the side of the anchor the popup is on, after it flipped to fit. Until
   * @effect/ui-kit has measured it in the browser, the `side` prop or the component's default.
   */
  readonly side: Side;
  /** `data-align`: how the popup lines up with the anchor along that side, after it shifted to fit. */
  readonly align: (typeof aligns)[number];
}

/** A positioner: the element @effect/ui-kit places next to the anchor. */
export interface PositionerState<Side extends string = (typeof sides)[number]>
  extends OpenState, PlacedState<Side> {
  /**
   * True with `data-anchor-hidden`, while the popup shows: the anchor is scrolled or clipped out
   * of view, or is not in the page. Hide the popup with it, such as with `visibility: hidden`.
   */
  readonly anchorHidden: boolean;
}

/** An arrow: the element that points at the anchor. */
export interface ArrowState<Side extends string = (typeof sides)[number]>
  extends OpenState, PlacedState<Side> {
  /**
   * True with `data-uncentered`: the popup shifted so far that the arrow cannot point at the
   * anchor's centre. It then stays at the popup's edge.
   */
  readonly uncentered: boolean;
}

/** A part that says when a change should skip its transition. */
export interface InstantState<Instant extends string> {
  /**
   * `data-instant`: why this change should skip its transition, and `null` while it should play.
   * Set `transitionDuration: "0s"` while it is not `null`.
   */
  readonly instant: Instant | null;
}

/** A viewport: the element around content that changes as the popup moves to another trigger. */
export interface ViewportState<Instant extends string> extends InstantState<Instant> {
  /** True with `data-transitioning`: the popup is moving from one trigger to another. */
  readonly transitioning: boolean;
  /**
   * `data-activation-direction`, while the popup moves: where the new trigger is from the last
   * one, as `left` or `right`, a space, then `up` or `down`, each left out within 5 pixels, so
   * `"right "`, `" down"` or `"left up"`. `null` otherwise. @effect/ui-kit measures it in the
   * browser and types it as a string.
   */
  readonly activationDirection: string | null;
}

/** A trigger that says whether its popup is open. */
export interface PopupOpenState {
  /**
   * True while the popup is open for this trigger, which then has `data-popup-open`. Read from the
   * trigger's `aria-expanded`: a Tooltip's trigger on the same element writes `data-popup-open`
   * for the tooltip.
   */
  readonly popupOpen: boolean;
}

/** A trigger that is a button of the component's own: Popover's, Menu's, Select's and Combobox's. */
export interface TriggerState extends PopupOpenState {
  /** True with `data-pressed`: the popup is open for this trigger. */
  readonly pressed: boolean;
  /** True with `data-disabled`. The button has the native `disabled`. */
  readonly disabled: boolean;
}

/** A mark inside a trigger that follows the popup, such as a chevron: Select's and Combobox's `icon`. */
export interface IconState {
  /** True with `data-popup-open`: the popup is open. Turn the icon with it. */
  readonly popupOpen: boolean;
}

/** An item of a popup's list. */
export interface ItemState {
  /** True with `data-highlighted`: the item the pointer or the keyboard is on. */
  readonly highlighted: boolean;
  /**
   * True with `data-disabled`. The item has `aria-disabled`, not the native `disabled`, so
   * `:disabled` does not match it.
   */
  readonly disabled: boolean;
}

/** An item that can be selected: an option of Select, Combobox and Autocomplete. */
export interface OptionState extends ItemState {
  /** True with `data-selected`: the item's value is selected. */
  readonly selected: boolean;
}

/** `open`, for a part with `data-open` and `data-closed`. */
export const openState = (attributes: Attributes): OpenState => ({
  open: has(attributes, "data-open"),
});

/** `open` and `transitionStatus`, for a part that also gets the two transition attributes. */
export const transitionState = (attributes: Attributes): TransitionState => ({
  ...openState(attributes),
  transitionStatus: transitionStatusOf(attributes),
});

/**
 * `side` and `align`, for a part with `data-side` and `data-align`. Pass `sides`, or the module's
 * own list where the component writes another value.
 */
export const placedState = <const Sides extends Values>(
  attributes: Attributes,
  among: Sides,
): PlacedState<Sides[number]> => ({
  side: oneOf(attributes, "data-side", among),
  align: oneOf(attributes, "data-align", aligns),
});

/** A positioner's state. */
export const positionerState = <const Sides extends Values>(
  attributes: Attributes,
  among: Sides,
): PositionerState<Sides[number]> => ({
  ...openState(attributes),
  ...placedState(attributes, among),
  anchorHidden: has(attributes, "data-anchor-hidden"),
});

/** An arrow's state. */
export const arrowState = <const Sides extends Values>(
  attributes: Attributes,
  among: Sides,
): ArrowState<Sides[number]> => ({
  ...openState(attributes),
  ...placedState(attributes, among),
  uncentered: has(attributes, "data-uncentered"),
});

/**
 * `instant`, for a part with `data-instant`. `instants` lists the component's own values: each
 * has its own reasons to skip a transition, typed as `PopoverInstant`, `MenuInstant` and the like.
 */
export const instantState = <const Instants extends ReadonlyArray<string>>(
  attributes: Attributes,
  instants: Instants,
): InstantState<Instants[number]> => ({
  instant: oneOfOrNull(attributes, "data-instant", instants),
});

/** A viewport's state. */
export const viewportState = <const Instants extends ReadonlyArray<string>>(
  attributes: Attributes,
  instants: Instants,
): ViewportState<Instants[number]> => ({
  ...instantState(attributes, instants),
  transitioning: has(attributes, "data-transitioning"),
  activationDirection: attributes["data-activation-direction"] ?? null,
});

/**
 * `popupOpen`, for a trigger with `aria-expanded`: Dialog's, Popover's, Menu's, Select's,
 * Combobox's, Autocomplete's and DatePicker's, and the detached triggers of the first three.
 * Every one of them also writes `data-popup-open`, and so does a Tooltip's or a PreviewCard's
 * trigger stacked on the same element, where the part applied last overwrites it. Those two write
 * no `aria-expanded`, so they have only `data-popup-open` to read and are right only when applied
 * last.
 */
export const popupOpenState = (attributes: Attributes): PopupOpenState => ({
  popupOpen: isTrue(attributes, "aria-expanded"),
});

/** A trigger's state, where the component also writes `data-pressed` and `data-disabled` on it. */
export const triggerState = (attributes: Attributes): TriggerState => ({
  ...popupOpenState(attributes),
  pressed: has(attributes, "data-pressed"),
  disabled: has(attributes, "data-disabled"),
});

/**
 * An icon's state. Read from `data-popup-open`: an icon has no `aria-expanded`. It is a `<span>`,
 * which no other part that writes the attribute takes, so nothing overwrites it.
 */
export const iconState = (attributes: Attributes): IconState => ({
  popupOpen: has(attributes, "data-popup-open"),
});

/** An item's state. */
export const itemState = (attributes: Attributes): ItemState => ({
  highlighted: has(attributes, "data-highlighted"),
  disabled: has(attributes, "data-disabled"),
});

/** An option's state. */
export const optionState = (attributes: Attributes): OptionState => ({
  ...itemState(attributes),
  selected: has(attributes, "data-selected"),
});
