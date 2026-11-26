import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type * as Popup from "./internal/popup.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type {
  PreviewCard,
  PreviewCardAlign,
  PreviewCardInstant,
  PreviewCardSide,
  PreviewCardTransitionStatus,
  PreviewCardTrigger,
} from "@effect/ui-kit/PreviewCard";
import type * as Component from "@effect/ui/Component";

import { previewCard as rules } from "./internal/functional-styles.ts";
import {
  arrowState,
  instantState,
  placedState,
  positionerState,
  sides,
  transitionState,
  viewportState,
} from "./internal/popup.ts";
import { has, type TransitionStatus } from "./internal/state.ts";
import { slot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-instant` on a preview card. `State` takes its type from
// them, so it promises no value the readers below cannot return, and `Reads` holds them against
// the installed @effect/ui-kit's.
const instants = ["focus", "dismiss"] as const;

/**
 * Why a change of a preview card skips its transition: `"focus"` while the card is open by
 * keyboard focus, and `"dismiss"` once Escape closed it.
 */
export type Instant = (typeof instants)[number];

/** A trigger's state, read from the data attributes @effect/ui-kit writes on it. */
export interface TriggerState {
  /**
   * True with `data-popup-open`: the card is open for this trigger. Of several triggers, only the
   * one that opened it, or the one `triggerId` names, has it. A Tooltip's, Dialog's, Popover's or
   * Menu's trigger part on the same link writes the attribute too, for its own popup, and
   * @effect/ui-kit writes nothing else that follows the card. So apply the card's part last,
   * `previewCard.trigger({ element: tooltip.trigger(h.a) })`: the other way round this follows
   * the other popup.
   */
  readonly popupOpen: boolean;
}

/** The backdrop's state, read from the data attributes @effect/ui-kit writes on it. */
export interface BackdropState extends Popup.TransitionState {
  /**
   * `"starting"` with `data-starting-style`, for the first frame after the card opens, and
   * `"ending"` with `data-ending-style`, while it closes. Put `transition*` on the base style and
   * the hidden look on both. @effect/ui-kit waits for the popup's transitions only, so the
   * backdrop's must not outlast them. Without a browser, as on the server, an open card stays at
   * `"starting"`.
   */
  readonly transitionStatus: TransitionStatus;
}

/** The positioner's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PositionerState extends Popup.PositionerState, Popup.InstantState<Instant> {}

/** The popup's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PopupState extends BackdropState, Popup.PlacedState, Popup.InstantState<Instant> {}

/** The arrow's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ArrowState extends Popup.ArrowState {}

/** The viewport's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ViewportState extends Popup.ViewportState<Instant> {}

/** Styles for each part of a PreviewCard, and for a `PreviewCardTrigger`. */
export interface Styles {
  /**
   * The `<a>` the card previews. `styledTrigger` gives a `PreviewCardTrigger` the same styles.
   */
  readonly trigger?: PartStyle<TriggerState>;
  readonly portal?: "@effect/ui-kit resets the portal's <div> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop and popup.";
  /**
   * The `<div>` that covers the page behind the card. This package positions it over the page;
   * override `position` for a card drawn in place. It takes no presses, so it usually has no
   * color.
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
   * The `<div>` with the card's content. @effect/ui-kit waits for its transitions before it
   * closes. With a `viewport`, its `--popup-width` and `--popup-height` go from the old content's
   * size to the new one's while the card moves to another trigger and are `auto` otherwise, and
   * on the top and left sides @effect/ui-kit then pins it inline, with `position: absolute`, to
   * the positioner's edge that faces the trigger.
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
   * draws its children in a `<div data-current>` of its own and, while the card moves to another
   * trigger, keeps the last content in a `<div data-previous>` before it. Neither is a part, so
   * no styles of this package reach them: they have `data-starting-style` and
   * `data-ending-style`, and @effect/ui-kit waits for their own transitions only.
   */
  readonly viewport?: PartStyle<ViewportState>;
}

// Everything this module reads from @effect/ui-kit's PreviewCard, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder but the trigger, which
// takes an options object, and the values of the enumerated attributes its states hold. `portal`
// passes through unstyled.
type Reads = Readonly<{
  Parts: PartReads<Styles, Readonly<{ trigger: WithOptions }>>;
  Values: Readonly<Pick<PopupState, "side" | "align" | "instant" | "transitionStatus">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof PreviewCard>;
  Values: Readonly<{
    side: PreviewCardSide;
    align: PreviewCardAlign;
    instant: PreviewCardInstant | null;
    transitionStatus: PreviewCardTransitionStatus;
  }>;
}>;

// What this module reads from @effect/ui-kit's PreviewCardTrigger: the builder it hooks when the
// app passes none, and the option it passes the hooked builder as.
type TriggerReads = Readonly<{
  Helper: Readonly<{ a: object }>;
  Options: Readonly<{ element?: object | undefined }>;
}>;

type TriggerHas = Readonly<{
  Helper: Parameters<typeof PreviewCardTrigger<never>>[0];
  Options: Parameters<typeof PreviewCardTrigger<never>>[1];
}>;

// The trigger writes no `aria-expanded`, so `data-popup-open` is all that follows the card.
const triggerState = (attributes: Attributes): TriggerState => ({
  popupOpen: has(attributes, "data-popup-open"),
});

const positionerOf = (attributes: Attributes): PositionerState => ({
  ...positionerState(attributes, sides),
  ...instantState(attributes, instants),
});

const popupState = (attributes: Attributes): PopupState => ({
  ...transitionState(attributes),
  ...placedState(attributes, sides),
  ...instantState(attributes, instants),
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
> = CheckedLayers<List, Styles, "PreviewCard", Before>;

/**
 * `PreviewCard` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `PreviewCard` in a view. Keep
 * `PreviewCard` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  previewCard: Supported<"PreviewCard", Has, Reads, typeof PreviewCard>,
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

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof PreviewCard<Msg, RV, RF>>[0],
    options: Parameters<typeof PreviewCard<Msg, RV, RF>>[1],
  ): ReturnType<typeof PreviewCard<Msg, RV, RF>> =>
    previewCard(h, {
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
        }),
    });
};

/**
 * `PreviewCardTrigger`, the link that opens a preview card drawn somewhere else, with the styles
 * of the `trigger` part for its state as one class on the element it returns. Pass it the styles
 * objects you pass `styled`: it reads their `trigger` and nothing else, so the two triggers look
 * alike. Call it once at module scope and use the result as you would `PreviewCardTrigger`. It
 * takes @effect/ui-kit's `PreviewCardTrigger`, not a styled one.
 */
export const styledTrigger = <const List extends ReadonlyArray<Styles>>(
  previewCardTrigger: Supported<
    "PreviewCardTrigger",
    TriggerHas,
    TriggerReads,
    typeof PreviewCardTrigger
  >,
  ...layers: Layers<List>
) => {
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const call = <Msg, R = never>(
    h: Parameters<typeof PreviewCardTrigger<Msg, R>>[0],
    options: Parameters<typeof PreviewCardTrigger<Msg, R>>[1],
  ): ReturnType<typeof PreviewCardTrigger<Msg, R>> =>
    previewCardTrigger(h, { ...options, element: withClass(options.element ?? h.a, trigger) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
