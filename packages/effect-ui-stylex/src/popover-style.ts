import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type * as Popup from "./internal/popup.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { DialogTransitionStatus } from "@effect/ui-kit/Dialog";
import type {
  Popover,
  PopoverAlign,
  PopoverInstant,
  PopoverSide,
  PopoverTrigger,
} from "@effect/ui-kit/Popover";
import type * as Component from "@effect/ui/Component";

import { popover as rules } from "./internal/functional-styles.ts";
import {
  arrowState,
  instantState,
  placedState,
  positionerState,
  sides,
  transitionState,
  triggerState,
  viewportState,
} from "./internal/popup.ts";
import { has, type TransitionStatus } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-instant` on a popover. `State` takes its type from them,
// so it promises no value the readers below cannot return, and `Reads` holds them against the
// installed @effect/ui-kit's.
const instants = ["click", "dismiss", "focus", "trigger-change"] as const;

/**
 * Why a change of a popover skips its transition: `"click"` for a trigger pressed with the
 * keyboard, `"dismiss"` for Escape, `"focus"` for focus leaving, and `"trigger-change"` once the
 * popup has moved to another trigger, until it closes.
 */
export type Instant = (typeof instants)[number];

/** A trigger's state, read from the attributes @effect/ui-kit writes on it. */
export interface TriggerState extends Popup.TriggerState {
  /**
   * True while the popover is open for this trigger, which then has `data-popup-open`. Of several
   * triggers, only the one that opened it, or the one `triggerId` names, has it. Read from the
   * trigger's `aria-expanded`: a Tooltip's trigger on the same button writes `data-popup-open`
   * for the tooltip.
   */
  readonly popupOpen: boolean;
  /**
   * True with `data-pressed`: the popover is open for this trigger by a press. False while the
   * mouse resting on a trigger with `openOnHover` opened it, until a press keeps it open.
   */
  readonly pressed: boolean;
  /**
   * True with `data-disabled`: the trigger's `disabled` option. The button has the native
   * `disabled`.
   */
  readonly disabled: boolean;
}

/** The backdrop's state, read from the data attributes @effect/ui-kit writes on it. */
export interface BackdropState extends Popup.TransitionState {
  /**
   * `"starting"` with `data-starting-style`, for the first frame after the popover opens, and
   * `"ending"` with `data-ending-style`, while it closes. Put `transition*` on the base style and
   * the hidden look on both. @effect/ui-kit waits for the popup's transitions only, so the
   * backdrop's must not outlast them. Without a browser, as on the server, an open popover stays
   * at `"starting"`.
   */
  readonly transitionStatus: TransitionStatus;
}

/** The positioner's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PositionerState extends Popup.PositionerState, Popup.InstantState<Instant> {}

/** The popup's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PopupState extends BackdropState, Popup.PlacedState, Popup.InstantState<Instant> {
  /**
   * True with `data-nested-dialog-open`: a Dialog drawn inside this popup is open. The popup's
   * `--nested-dialogs` custom property counts them, for `var()` in its styles.
   */
  readonly nestedDialogOpen: boolean;
}

/** The arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ArrowState extends Popup.ArrowState {}

/** The viewport's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ViewportState extends Popup.ViewportState<Instant> {}

/** Styles for each part of a Popover, and for a `PopoverTrigger`. */
export interface Styles {
  /**
   * A `<button>` that opens the popover, and closes it when pressed while it is open for it.
   * `styledTrigger` gives a `PopoverTrigger` the same styles.
   */
  readonly trigger?: PartStyle<TriggerState>;
  readonly portal?: "@effect/ui-kit resets the portal's <dialog> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop and popup.";
  /**
   * The `<div>` that covers the page behind the popup. This package positions it over the page;
   * override `position` for a popover drawn in place. A popover is not modal unless `modal` is
   * set, so a backdrop usually has no color.
   */
  readonly backdrop?: PartStyle<BackdropState>;
  /**
   * The `<div>` that @effect/ui-kit places next to the trigger, inline. The `sideOffset` prop is
   * padding on its side that faces the trigger, so keep it without a background, border or
   * padding of its own. It has `--anchor-width`, `--anchor-height`, `--available-width`,
   * `--available-height` and `--transform-origin` for `var()` in the popup's styles, which the
   * browser measures, and with a `viewport` also `--positioner-width` and `--positioner-height`.
   */
  readonly positioner?: PartStyle<PositionerState>;
  /**
   * The `<div>` with the popover's content. @effect/ui-kit waits for its transitions before it
   * closes. With a `viewport`, its `--popup-width` and `--popup-height` go from the old content's
   * size to the new one's while the popover moves to another trigger and are `auto` otherwise,
   * and on the top and left sides @effect/ui-kit then pins it inline, with `position: absolute`,
   * to the positioner's edge that faces the trigger.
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
  /**
   * The `<div>` around content that changes with the trigger, inside the popup. @effect/ui-kit
   * draws its children in a `<div data-current>` of its own and, while the popover moves to
   * another trigger, keeps the last content in a `<div data-previous>` before it. Neither is a
   * part, so no styles of this package reach them: they have `data-starting-style` and
   * `data-ending-style`, and @effect/ui-kit waits for their own transitions only.
   */
  readonly viewport?: PartStyle<ViewportState>;
  /** The heading, `<h1>` to `<h6>`, that names the popover. */
  readonly title?: StatelessPart;
  /** The `<p>` that describes the popover. */
  readonly description?: StatelessPart;
  /** A `<button>` that closes the popover. */
  readonly close?: StatelessPart;
}

// Everything this module reads from @effect/ui-kit's Popover, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder but the trigger, which
// takes an options object, and the values of the enumerated attributes its states hold. `portal`,
// `initialFocus` and `finalFocus` pass through unstyled.
type Reads = Readonly<{
  Parts: PartReads<Styles, Readonly<{ trigger: WithOptions }>>;
  Values: Readonly<Pick<PopupState, "side" | "align" | "instant" | "transitionStatus">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Popover>;
  Values: Readonly<{
    side: PopoverSide;
    align: PopoverAlign;
    instant: PopoverInstant | null;
    transitionStatus: DialogTransitionStatus;
  }>;
}>;

// What this module reads from @effect/ui-kit's PopoverTrigger: the builder it hooks when the app
// passes none, and the option it passes the hooked builder as.
type TriggerReads = Readonly<{
  Helper: Readonly<{ button: object }>;
  Options: Readonly<{ element?: object | undefined }>;
}>;

type TriggerHas = Readonly<{
  Helper: Parameters<typeof PopoverTrigger<never>>[0];
  Options: Parameters<typeof PopoverTrigger<never>>[1];
}>;

const positionerOf = (attributes: Attributes): PositionerState => ({
  ...positionerState(attributes, sides),
  ...instantState(attributes, instants),
});

const popupState = (attributes: Attributes): PopupState => ({
  ...transitionState(attributes),
  ...placedState(attributes, sides),
  ...instantState(attributes, instants),
  nestedDialogOpen: has(attributes, "data-nested-dialog-open"),
});

const arrowOf = (attributes: Attributes): ArrowState => arrowState(attributes, sides);

const viewportOf = (attributes: Attributes): ViewportState => viewportState(attributes, instants);

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Popover", Before>;

/**
 * `Popover` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Popover` in a view. Keep `Popover`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  popover: Supported<"Popover", Has, Reads, typeof Popover>,
  ...layers: Layers<List>
) => {
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const backdrop = slot(layers, transitionState, (styles: Styles) => styles.backdrop, {
    before: rules.backdrop,
  });

  const positioner = slot(layers, positionerOf, (styles: Styles) => styles.positioner);
  const popup = slot(layers, popupState, (styles: Styles) => styles.popup);
  const arrow = slot(layers, arrowOf, (styles: Styles) => styles.arrow);
  const viewport = slot(layers, viewportOf, (styles: Styles) => styles.viewport);
  const title = staticSlot(layers, (styles: Styles) => styles.title);
  const description = staticSlot(layers, (styles: Styles) => styles.description);
  const close = staticSlot(layers, (styles: Styles) => styles.close);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Popover<Msg, RV, RF>>[0],
    options: Parameters<typeof Popover<Msg, RV, RF>>[1],
  ): ReturnType<typeof Popover<Msg, RV, RF>> =>
    popover(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          trigger: (part) => parts.trigger({ ...part, element: withClass(part.element, trigger) }),
          backdrop: (element) => parts.backdrop(withClass(element, backdrop)),
          positioner: (element) => parts.positioner(withClass(element, positioner)),
          popup: (element) => parts.popup(withClass(element, popup)),
          arrow: (element) => parts.arrow(withClass(element, arrow)),
          viewport: (element) => parts.viewport(withClass(element, viewport)),
          title: (element) => parts.title(withClass(element, title)),
          description: (element) => parts.description(withClass(element, description)),
          close: (element) => parts.close(withClass(element, close)),
        }),
    });
};

/**
 * `PopoverTrigger`, the button that opens a popover drawn somewhere else, with the styles of the
 * `trigger` part for its state as one class on the element it returns. Pass it the styles objects
 * you pass `styled`: it reads their `trigger` and nothing else, so the two triggers look alike.
 * Call it once at module scope and use the result as you would `PopoverTrigger`. It takes
 * @effect/ui-kit's `PopoverTrigger`, not a styled one.
 */
export const styledTrigger = <const List extends ReadonlyArray<Styles>>(
  popoverTrigger: Supported<"PopoverTrigger", TriggerHas, TriggerReads, typeof PopoverTrigger>,
  ...layers: Layers<List>
) => {
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const call = <Msg, R = never>(
    h: Parameters<typeof PopoverTrigger<Msg, R>>[0],
    options: Parameters<typeof PopoverTrigger<Msg, R>>[1],
  ): ReturnType<typeof PopoverTrigger<Msg, R>> =>
    popoverTrigger(h, { ...options, element: withClass(options.element ?? h.button, trigger) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
