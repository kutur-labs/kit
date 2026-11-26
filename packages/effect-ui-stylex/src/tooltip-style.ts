import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type * as Popup from "./internal/popup.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Tooltip, TooltipAlign, TooltipSide } from "@effect/ui-kit/Tooltip";
import type * as Component from "@effect/ui/Component";

import { popoverBox } from "./internal/functional-styles.ts";
import {
  arrowState,
  instantState,
  openState,
  placedState,
  positionerState,
  sides,
} from "./internal/popup.ts";
import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-instant` on a tooltip. `State` takes its type from them,
// so it promises no value the readers below cannot return. @effect/ui-kit exports no type for
// them: they are in its private Model, so test/drift/tooltip.test.ts holds the list against what
// the view writes.
const instants = ["focus", "dismiss", "delay"] as const;

/**
 * Why a change of a tooltip skips its transition: `"focus"` when keyboard focus opened it,
 * `"dismiss"` when a click on the trigger or Escape closed it, and `"delay"` when a
 * `TooltipProvider` let it open without its hover delay or another tooltip of the group replaced
 * it.
 */
export type Instant = (typeof instants)[number];

/** The trigger's state, read from the data attributes @effect/ui-kit writes on it. */
export interface TriggerState {
  /**
   * True with `data-popup-open`: the tooltip shows. A Dialog's, Popover's, Menu's or
   * PreviewCard's trigger part on the same element writes the attribute too, for its own popup,
   * and @effect/ui-kit writes nothing else that follows the tooltip. So apply the tooltip's part
   * last, `tooltip.trigger(dialog.trigger(h.button))`: the other way round this follows the other
   * popup.
   */
  readonly popupOpen: boolean;
  /**
   * True with `data-trigger-disabled`: the tooltip's `disabled` prop, with which it never shows.
   * The element itself stays enabled.
   */
  readonly triggerDisabled: boolean;
}

/** The positioner's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PositionerState extends Popup.PositionerState {}

/** The popup's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PopupState
  extends Popup.OpenState, Popup.PlacedState, Popup.InstantState<Instant> {}

/** The arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ArrowState extends Popup.ArrowState, Popup.InstantState<Instant> {}

/** Styles for each part of a Tooltip. */
export interface Styles {
  /** The `<button>` or `<a>` the tooltip describes. */
  readonly trigger?: PartStyle<TriggerState>;
  /**
   * The `<div>` that @effect/ui-kit places next to the trigger, inline. It is a manual popover in
   * the top layer, and this package resets the box the browser gives one. The `sideOffset` prop
   * is padding on its side that faces the trigger, so keep it without a background, border or
   * padding of its own. It has `--anchor-width`, `--anchor-height`, `--available-width`,
   * `--available-height` and `--transform-origin` for `var()` in the popup's styles, which the
   * browser measures. The browser hides it the moment the tooltip closes: for the popup's exit
   * to show, transition `display` and `overlay` here with `transitionBehavior: "allow-discrete"`
   * for as long as the exit takes.
   */
  readonly positioner?: PartStyle<PositionerState>;
  /**
   * The `<div>` with the tooltip's text. A tooltip has no transition status. `@starting-style`
   * on the popup animates its entry, and its closed look under `!state.open` the exit, which
   * shows only while the positioner, the popover around it, transitions `display` and `overlay`
   * with `transitionBehavior: "allow-discrete"`.
   */
  readonly popup?: PartStyle<PopupState>;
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
}

// Everything this module reads from @effect/ui-kit's Tooltip, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder, and the values of
// the enumerated attributes its states hold.
type Reads = Readonly<{
  Parts: PartReads<Styles>;
  Values: Readonly<Pick<PopupState, "side" | "align">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Tooltip>;
  Values: Readonly<{ side: TooltipSide; align: TooltipAlign }>;
}>;

const triggerState = (attributes: Attributes): TriggerState => ({
  popupOpen: has(attributes, "data-popup-open"),
  triggerDisabled: has(attributes, "data-trigger-disabled"),
});

const positionerOf = (attributes: Attributes): PositionerState =>
  positionerState(attributes, sides);

const popupState = (attributes: Attributes): PopupState => ({
  ...openState(attributes),
  ...placedState(attributes, sides),
  ...instantState(attributes, instants),
});

const arrowOf = (attributes: Attributes): ArrowState => ({
  ...arrowState(attributes, sides),
  ...instantState(attributes, instants),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Tooltip", Before>;

/**
 * `Tooltip` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Tooltip` in a view. Keep `Tooltip`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property. A `TooltipProvider` draws nothing, so use
 * @effect/ui-kit's own.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  tooltip: Supported<"Tooltip", Has, Reads, typeof Tooltip>,
  ...layers: Layers<List>
) => {
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const positioner = slot(layers, positionerOf, (styles: Styles) => styles.positioner, {
    before: popoverBox.reset,
  });

  const popup = slot(layers, popupState, (styles: Styles) => styles.popup);
  const arrow = slot(layers, arrowOf, (styles: Styles) => styles.arrow);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Tooltip<Msg, RV, RF>>[0],
    options: Parameters<typeof Tooltip<Msg, RV, RF>>[1],
  ): ReturnType<typeof Tooltip<Msg, RV, RF>> =>
    tooltip(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          positioner: (element) => parts.positioner(withClass(element, positioner)),
          popup: (element) => parts.popup(withClass(element, popup)),
          arrow: (element) => parts.arrow(withClass(element, arrow)),
        }),
    });
};
