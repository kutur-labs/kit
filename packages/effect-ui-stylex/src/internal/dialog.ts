// What DialogStyle shares with the namespaces built on @effect/ui-kit's Dialog: the readers of a
// Dialog part's state, and the parts with their slots. AlertDialog is a function that declares a
// Dialog and hands its view the Dialog's own parts, so AlertDialogStyle wraps them with
// `styledParts` as DialogStyle does. Drawer draws a Dialog and writes more attributes on its
// parts, so DrawerStyle spreads the readers into its own.
import type { BackdropState, PopupState, Styles, TriggerState } from "../dialog-style.ts";
import type { Dialog } from "@effect/ui-kit/Dialog";
import type * as Component from "@effect/ui/Component";

import { dialog as rules } from "./functional-styles.ts";
import { popupOpenState } from "./popup.ts";
import { has, transitionStatusOf } from "./state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./styled.ts";

/** A Dialog trigger's state, which a `DialogTrigger` and a Drawer's trigger share. */
export const triggerState = (attributes: Attributes): TriggerState => popupOpenState(attributes);

/** The state of a Dialog's backdrop. */
export const backdropState = (attributes: Attributes): BackdropState => ({
  open: has(attributes, "data-open"),
  transitionStatus: transitionStatusOf(attributes),
});

/** The state of a Dialog's viewport and popup. */
export const popupState = (attributes: Attributes): PopupState => ({
  ...backdropState(attributes),
  nested: has(attributes, "data-nested"),
  nestedDialogOpen: has(attributes, "data-nested-dialog-open"),
});

// The parts @effect/ui-kit gives a Dialog's view, and an AlertDialog's.
type Parts = Component.Headless.Parts<typeof Dialog>;

/**
 * A function from a Dialog's parts to the same parts, each adding the class of `layers` for its
 * state to the builder it gets. `portal`, `initialFocus` and `finalFocus` pass through unstyled.
 * Call it once per `styled`: it builds each part's slot.
 */
export const styledParts = (layers: ReadonlyArray<Styles>) => {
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

  return (parts: Parts): Parts => ({
    ...parts,
    trigger: (element) => parts.trigger(withClass(element, trigger)),
    backdrop: (element) => parts.backdrop(withClass(element, backdrop)),
    viewport: (element) => parts.viewport(withClass(element, viewport)),
    popup: (element) => parts.popup(withClass(element, popup)),
    title: (element) => parts.title(withClass(element, title)),
    description: (element) => parts.description(withClass(element, description)),
    close: (element) => parts.close(withClass(element, close)),
  });
};
