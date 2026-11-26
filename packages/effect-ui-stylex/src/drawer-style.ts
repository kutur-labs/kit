import type * as Dialog from "./dialog-style.ts";
import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type { TransitionStatus } from "./internal/state.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { DialogTransitionStatus } from "@effect/ui-kit/Dialog";
import type { Drawer, DrawerProvider, DrawerSwipeDirection } from "@effect/ui-kit/Drawer";
import type * as Component from "@effect/ui/Component";

import { backdropState, popupState, triggerState } from "./internal/dialog.ts";
import { dialog as rules } from "./internal/functional-styles.ts";
import { has, oneOf } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-swipe-direction`, a drawer's default first. `State` takes
// its type from them, so it promises no value the readers below cannot return, and `Reads` holds
// them against the installed @effect/ui-kit's.
const swipeDirections = ["down", "up", "left", "right"] as const;

/**
 * The direction a swipe moves a drawer in: for the popup, the one that dismisses it, which is
 * also the edge it sits on, and for a swipe area, the one that opens it.
 */
export type SwipeDirection = (typeof swipeDirections)[number];

/** A trigger's state, read from the attributes @effect/ui-kit writes on it: a Dialog trigger's. */
export interface TriggerState extends Dialog.TriggerState {}

/** The backdrop's state, read from the data attributes @effect/ui-kit writes on it. */
export interface BackdropState extends Dialog.BackdropState {
  /** True with `data-swiping`: a swipe is moving the drawer, from its popup or from a swipe area. */
  readonly swiping: boolean;
  /**
   * True with `data-swipe-dismiss`: the drawer is closing because a swipe dismissed it. The
   * popup's `--drawer-swipe-strength` then says how fast the swipe was.
   */
  readonly swipeDismiss: boolean;
}

/** The viewport's state, read from the data attributes @effect/ui-kit writes on it: a Dialog's. */
export interface ViewportState extends Dialog.PopupState {}

/** The popup's state, read from the data attributes @effect/ui-kit writes on it. */
export interface PopupState extends Dialog.PopupState {
  /** True with `data-swiping`: a swipe is moving the drawer, from its popup or from a swipe area. */
  readonly swiping: boolean;
  /**
   * `data-swipe-direction`: the `swipeDirection` prop, `"down"` when left out. Place the popup at
   * that edge and move it along that axis.
   */
  readonly swipeDirection: SwipeDirection;
  /** True with `data-swipe-dismiss`: the drawer is closing because a swipe dismissed it. */
  readonly swipeDismiss: boolean;
  /** True with `data-expanded`: the drawer rests at the snap point `1`, its full height. */
  readonly expanded: boolean;
  /**
   * True with `data-nested-drawer-open`: a drawer inside this one is open. The popup's
   * `--nested-drawers` custom property counts them, for `var()` in its styles.
   */
  readonly nestedDrawerOpen: boolean;
  /** True with `data-nested-drawer-swiping`: a swipe is moving a drawer inside this one. */
  readonly nestedDrawerSwiping: boolean;
}

/** The snap trigger's state, read from the data attribute @effect/ui-kit writes on it. */
export interface SnapTriggerState {
  /**
   * True with `data-disabled`: the drawer has no other snap point to move to, or swipes left or
   * right. The button has the native `disabled`.
   */
  readonly disabled: boolean;
}

/** A swipe area's state, read from the data attributes @effect/ui-kit writes on it. */
export interface SwipeAreaState {
  /** True with `data-open`, false with `data-closed`: the drawer's `open` prop. */
  readonly open: boolean;
  /** True with `data-disabled`: the area's `disabled` option. A swipe on it does nothing. */
  readonly disabled: boolean;
  /**
   * `data-swipe-direction`: the direction a swipe on the area opens the drawer in, which is the
   * area's `swipeDirection` option, or the opposite of the drawer's when left out.
   */
  readonly swipeDirection: SwipeDirection;
  /** True with `data-swiping`: a swipe that started on this area is moving the drawer. */
  readonly swiping: boolean;
}

/** The state of a DrawerProvider's parts, read from the data attributes @effect/ui-kit writes on them. */
export interface IndentState {
  /** True with `data-active`, false with `data-inactive`: a drawer below the provider is open. */
  readonly active: boolean;
}

/** Styles for each part of a Drawer, and of a `DrawerProvider`. */
export interface Styles {
  /** A `<button>` that opens the drawer, and closes it when pressed while it is open for it. */
  readonly trigger?: PartStyle<TriggerState>;
  readonly portal?: "@effect/ui-kit resets the portal's <dialog> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop, viewport and popup.";
  /**
   * The `<div>` that covers the page behind the popup. This package positions it over the page;
   * override `position` for a drawer drawn in place. It has `--drawer-swipe-progress`, from `0`
   * while the drawer is open to `1` once it is swiped away, to fade it with `var()`, and in the
   * browser `--drawer-height`, the drawer's height, while the drawer is swiped.
   */
  readonly backdrop?: PartStyle<BackdropState>;
  /**
   * The `<div>` that places the popup. This package spans it over the page; lay the popup out in
   * it, at the edge the drawer swipes to, and override `position` for a drawer drawn in place.
   * With `virtualKeyboard`, it has `--drawer-keyboard-inset` in the browser while the software
   * keyboard covers part of it: read it as `var(--drawer-keyboard-inset, 0px)`.
   */
  readonly viewport?: PartStyle<ViewportState>;
  /**
   * The `<div>` with the drawer's content, which a swipe moves. @effect/ui-kit waits for its
   * transitions before it closes, and writes the swipe as custom properties for you to move the
   * popup with: `--drawer-swipe-movement-x` and `--drawer-swipe-movement-y`, and with snap points
   * `--drawer-snap-point-offset`, as in
   * `translate: "0 calc(var(--drawer-snap-point-offset) + var(--drawer-swipe-movement-y))"`. It
   * also has `--drawer-swipe-strength`, from `0.1` for the fastest swipe to `1`, to scale a
   * `transitionDuration` with, `--drawer-height`, `--drawer-frontmost-height`, `--nested-drawers`
   * and a Dialog's `--nested-dialogs`. While a swipe runs, @effect/ui-kit sets `transition: none`
   * on it inline in the browser, so the popup follows the finger.
   */
  readonly popup?: PartStyle<PopupState>;
  /**
   * The `<div>` inside the popup where a drag with a mouse or a pen selects text and starts no
   * swipe.
   */
  readonly content?: StatelessPart;
  /** The heading, `<h1>` to `<h6>`, that names the drawer. */
  readonly title?: StatelessPart;
  /** The `<p>` that describes the drawer. */
  readonly description?: StatelessPart;
  /** A `<button>` that closes the drawer. */
  readonly close?: StatelessPart;
  /**
   * A `<div>` outside the portal that a swipe opens the drawer from. @effect/ui-kit sets its
   * `touch-action` inline, and `pointer-events` while it takes no swipe. Place it along an edge of
   * the screen, such as with `position: "fixed"`, and give it a size.
   */
  readonly swipeArea?: PartStyle<SwipeAreaState>;
  /** A `<button>` that moves the drawer to its next snap point. */
  readonly snapTrigger?: PartStyle<SnapTriggerState>;
  /** The `<div>` live region that announces the snap point the drawer rests at. */
  readonly snapStatus?: StatelessPart;
  /**
   * A DrawerProvider's `<div>` around the page, which `styledProvider` styles. It has
   * `--drawer-swipe-progress`, and in the browser `--drawer-height`, the height of the frontmost
   * drawer, while one is swiped, to scale the page behind a drawer with `var()`.
   */
  readonly indent?: PartStyle<IndentState>;
  /** A DrawerProvider's `<div>` behind the indent, which `styledProvider` styles. */
  readonly indentBackground?: PartStyle<IndentState>;
}

// The parts of `Styles` that a DrawerProvider draws. The others are a Drawer's.
type ProviderParts = "indent" | "indentBackground";

// Everything this module reads from @effect/ui-kit's Drawer, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder but the swipe area,
// which takes an options object, and the values of the enumerated attributes its states hold.
// `portal`, `initialFocus` and `finalFocus` pass through unstyled.
type Reads = Readonly<{
  Parts: PartReads<Omit<Styles, ProviderParts>, Readonly<{ swipeArea: WithOptions }>>;
  Values: Readonly<{ swipeDirection: SwipeDirection; transitionStatus: TransitionStatus }>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Drawer>;
  Values: Readonly<{
    swipeDirection: DrawerSwipeDirection;
    transitionStatus: DialogTransitionStatus;
  }>;
}>;

// The same for @effect/ui-kit's DrawerProvider.
type ProviderReads = Readonly<{ Parts: PartReads<Pick<Styles, ProviderParts>> }>;

type ProviderHas = Readonly<{ Parts: Component.Headless.Parts<typeof DrawerProvider> }>;

// A drawer draws a Dialog and adds its own attributes to the Dialog's backdrop and popup.
const backdropOf = (attributes: Attributes): BackdropState => ({
  ...backdropState(attributes),
  swiping: has(attributes, "data-swiping"),
  swipeDismiss: has(attributes, "data-swipe-dismiss"),
});

const popupOf = (attributes: Attributes): PopupState => ({
  ...popupState(attributes),
  swiping: has(attributes, "data-swiping"),
  swipeDirection: oneOf(attributes, "data-swipe-direction", swipeDirections),
  swipeDismiss: has(attributes, "data-swipe-dismiss"),
  expanded: has(attributes, "data-expanded"),
  nestedDrawerOpen: has(attributes, "data-nested-drawer-open"),
  nestedDrawerSwiping: has(attributes, "data-nested-drawer-swiping"),
});

const snapTriggerState = (attributes: Attributes): SnapTriggerState => ({
  disabled: has(attributes, "data-disabled"),
});

const swipeAreaState = (attributes: Attributes): SwipeAreaState => ({
  open: has(attributes, "data-open"),
  disabled: has(attributes, "data-disabled"),
  swipeDirection: oneOf(attributes, "data-swipe-direction", swipeDirections),
  swiping: has(attributes, "data-swiping"),
});

const indentState = (attributes: Attributes): IndentState => ({
  active: has(attributes, "data-active"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Drawer", Before>;

/**
 * `Drawer` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Drawer` in a view. Keep `Drawer`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  drawer: Supported<"Drawer", Has, Reads, typeof Drawer>,
  ...layers: Layers<List>
) => {
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const backdrop = slot(layers, backdropOf, (styles: Styles) => styles.backdrop, {
    before: rules.backdrop,
  });

  const viewport = slot(layers, popupState, (styles: Styles) => styles.viewport, {
    before: rules.viewport,
  });

  const popup = slot(layers, popupOf, (styles: Styles) => styles.popup);
  const content = staticSlot(layers, (styles: Styles) => styles.content);
  const title = staticSlot(layers, (styles: Styles) => styles.title);
  const description = staticSlot(layers, (styles: Styles) => styles.description);
  const close = staticSlot(layers, (styles: Styles) => styles.close);
  const swipeArea = slot(layers, swipeAreaState, (styles: Styles) => styles.swipeArea);
  const snapTrigger = slot(layers, snapTriggerState, (styles: Styles) => styles.snapTrigger);
  const snapStatus = staticSlot(layers, (styles: Styles) => styles.snapStatus);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Drawer<Msg, RV, RF>>[0],
    options: Parameters<typeof Drawer<Msg, RV, RF>>[1],
  ): ReturnType<typeof Drawer<Msg, RV, RF>> =>
    drawer(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          backdrop: (element) => parts.backdrop(withClass(element, backdrop)),
          viewport: (element) => parts.viewport(withClass(element, viewport)),
          popup: (element) => parts.popup(withClass(element, popup)),
          content: (element) => parts.content(withClass(element, content)),
          title: (element) => parts.title(withClass(element, title)),
          description: (element) => parts.description(withClass(element, description)),
          close: (element) => parts.close(withClass(element, close)),
          swipeArea: (part) =>
            parts.swipeArea({ ...part, element: withClass(part.element, swipeArea) }),
          snapTrigger: (element) => parts.snapTrigger(withClass(element, snapTrigger)),
          snapStatus: (element) => parts.snapStatus(withClass(element, snapStatus)),
        }),
    });
};

/**
 * `DrawerProvider`, which scales the page behind the drawers below it, whose parts add the styles
 * for their state as one class on the builder they get. Pass it the styles objects you pass
 * `styled`: it reads their `indent` and `indentBackground` and nothing else. Call it once at
 * module scope and use the result as you would `DrawerProvider` in a view.
 */
export const styledProvider = <const List extends ReadonlyArray<Styles>>(
  drawerProvider: Supported<"DrawerProvider", ProviderHas, ProviderReads, typeof DrawerProvider>,
  ...layers: Layers<List>
) => {
  const indent = slot(layers, indentState, (styles: Styles) => styles.indent);

  const indentBackground = slot(layers, indentState, (styles: Styles) => styles.indentBackground);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof DrawerProvider<Msg, RV, RF>>[0],
    options: Parameters<typeof DrawerProvider<Msg, RV, RF>>[1],
  ): ReturnType<typeof DrawerProvider<Msg, RV, RF>> =>
    drawerProvider(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          indent: (element) => parts.indent(withClass(element, indent)),
          indentBackground: (element) =>
            parts.indentBackground(withClass(element, indentBackground)),
        }),
    });
};
