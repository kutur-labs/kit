import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Dialog, DialogTransitionStatus } from "@effect/ui-kit/Dialog";
import type * as Component from "@effect/ui/Component";

import { dialog as rules } from "./internal/functional-styles.ts";
import { has, isTrue, transitionStatusOf, type TransitionStatus } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./internal/styled.ts";

/** A trigger's state, read from the attributes @effect/ui-kit writes on it. */
export interface TriggerState {
  /**
   * True while the dialog is open for this trigger, which then has `data-popup-open`. Of several
   * triggers, only the one that opened it, or the one `triggerId` names, has it. Read from the
   * trigger's `aria-expanded`: a Tooltip's trigger on the same button writes `data-popup-open`
   * for the tooltip.
   */
  readonly popupOpen: boolean;
}

/** The backdrop's state, read from the data attributes @effect/ui-kit writes on it. */
export interface BackdropState {
  /** True with `data-open`, false with `data-closed`: the `open` prop, not whether it still shows. */
  readonly open: boolean;
  /**
   * `"starting"` with `data-starting-style`, for the first frame after the dialog opens, and
   * `"ending"` with `data-ending-style`, while it closes. Put `transition*` on the base style and
   * the hidden look on both. @effect/ui-kit waits for the popup's transitions only, so the
   * backdrop's must not outlast them. Without a browser, as on the server, an open dialog stays
   * at `"starting"`.
   */
  readonly transitionStatus: TransitionStatus;
}

/** The viewport's and the popup's state, read from the data attributes @effect/ui-kit writes on them. */
export interface PopupState extends BackdropState {
  /** True with `data-nested`: the dialog is drawn inside another dialog's popup. */
  readonly nested: boolean;
  /**
   * True with `data-nested-dialog-open`: a dialog inside this one is open. The popup's
   * `--nested-dialogs` custom property counts them, for `var()` in its styles.
   */
  readonly nestedDialogOpen: boolean;
}

/** Styles for each part of a Dialog. */
export interface Styles {
  /** A `<button>` that opens the dialog, and closes it when pressed while it is open for it. */
  readonly trigger?: PartStyle<TriggerState>;
  readonly portal?: "@effect/ui-kit resets the portal's <dialog> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop, viewport and popup.";
  /**
   * The `<div>` that covers the page behind the popup. This package positions it over the page;
   * override `position` for a dialog drawn in place. A nested dialog draws none unless
   * `forceRenderBackdrop` is set.
   */
  readonly backdrop?: PartStyle<BackdropState>;
  /**
   * The `<div>` that places the popup. This package spans it over the page; lay the popup out in
   * it, such as with `display: grid` and `placeItems: center`, and override `position` for a
   * dialog drawn in place.
   */
  readonly viewport?: PartStyle<PopupState>;
  /** The `<div>` with the dialog's content. @effect/ui-kit waits for its transitions before it closes. */
  readonly popup?: PartStyle<PopupState>;
  /** The heading, `<h1>` to `<h6>`, that names the dialog. */
  readonly title?: StatelessPart;
  /** The `<p>` that describes the dialog. */
  readonly description?: StatelessPart;
  /** A `<button>` that closes the dialog. */
  readonly close?: StatelessPart;
}

// Everything this module reads from @effect/ui-kit's Dialog, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder, and the values of the
// transition status its states hold. `portal`, `initialFocus` and `finalFocus` pass through
// unstyled.
type Reads = Readonly<{
  Parts: PartReads<Styles>;
  Values: Readonly<{ transitionStatus: TransitionStatus }>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Dialog>;
  Values: Readonly<{ transitionStatus: DialogTransitionStatus }>;
}>;

const triggerState = (attributes: Attributes): TriggerState => ({
  popupOpen: isTrue(attributes, "aria-expanded"),
});

const backdropState = (attributes: Attributes): BackdropState => ({
  open: has(attributes, "data-open"),
  transitionStatus: transitionStatusOf(attributes),
});

const popupState = (attributes: Attributes): PopupState => ({
  ...backdropState(attributes),
  nested: has(attributes, "data-nested"),
  nestedDialogOpen: has(attributes, "data-nested-dialog-open"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Dialog", Before>;

/**
 * `Dialog` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Dialog` in a view. Keep `Dialog`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to layer
 * them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  dialog: Supported<"Dialog", Has, Reads, typeof Dialog>,
  ...layers: Layers<List>
) => {
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const backdrop = slot(layers, backdropState, (styles: Styles) => styles.backdrop, {
    before: rules.backdrop,
  });

  const viewport = slot(layers, popupState, (styles: Styles) => styles.viewport, {
    before: rules.viewport,
  });

  const popup = slot(layers, popupState, (styles: Styles) => styles.popup);
  const title = staticSlot(layers, (styles: Styles) => styles.title);
  const description = staticSlot(layers, (styles: Styles) => styles.description);
  const close = staticSlot(layers, (styles: Styles) => styles.close);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Dialog<Msg, RV, RF>>[0],
    options: Parameters<typeof Dialog<Msg, RV, RF>>[1],
  ): ReturnType<typeof Dialog<Msg, RV, RF>> =>
    dialog(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          backdrop: (element) => parts.backdrop(withClass(element, backdrop)),
          viewport: (element) => parts.viewport(withClass(element, viewport)),
          popup: (element) => parts.popup(withClass(element, popup)),
          title: (element) => parts.title(withClass(element, title)),
          description: (element) => parts.description(withClass(element, description)),
          close: (element) => parts.close(withClass(element, close)),
        }),
    });
};
