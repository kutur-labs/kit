// Dialog: the elements of effect/ui/kit's Dialog, drawn. Each takes the view's `h` and the parts
// `Dialog` hands its view, applies its own part and returns the element, for the caller to chain
// its children on.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiDialog from "effect/ui/kit/Dialog";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Cross } from "../design/icons.ts";
import { Button } from "./button.ts";
import {
  backdrop,
  corner,
  description,
  footer,
  header,
  popup,
  title,
  viewport,
} from "./dialog.css.ts";

// The component itself is effect/ui/kit's: its props, events, `Story.parts` and Scenes apply as
// its documentation says.
export { Dialog, DialogTrigger } from "effect/ui/kit/Dialog";

/** What `Dialog`'s view gets: its parts, and its state as plain values. */
export type DialogParts = Component.Headless.Parts<typeof UiDialog.Dialog>;

/** The dimmed layer behind the popup. `undefined` in a nested dialog. */
export const DialogBackdrop = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "backdrop" | "transitionStatus">,
  options: Recipe.Options<typeof backdrop, "away"> = {},
) =>
  Style.on(h, "div", backdrop, {
    props: { away: dialog.transitionStatus !== null },
    override: options.style,
    part: dialog.backdrop,
  });

/** The layer that centres the popup on the page. */
export const DialogViewport = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "viewport">,
  options: Recipe.Options<typeof viewport> = {},
) => Style.on(h, "div", viewport, { override: options.style, part: dialog.viewport });

/** The name of a width of `DialogPopup`: 24, 32 or 44rem at most. */
export type DialogWidth = NonNullable<Recipe.Props<typeof popup>["width"]>;

/**
 * What `DialogPopup` and `DialogContent` take: `width`, `md` when left out, and an override. The
 * popup scrolls, so `overflow` stays its own.
 */
export type DialogPopupOptions = Recipe.Options<typeof popup, "away">;

// What the kit's state is to the popup's recipe, for the popup alone and in its portal.
const popupProps = (
  dialog: Pick<DialogParts, "transitionStatus">,
  options: DialogPopupOptions,
) => ({
  width: options.width,
  away: dialog.transitionStatus !== null,
});

/**
 * The panel. It fades and grows in and leaves faster, and effect/ui/kit closes the dialog when
 * its transition ends.
 */
export const DialogPopup = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "popup" | "transitionStatus">,
  options: DialogPopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(dialog, options),
    override: options.style,
    part: dialog.popup,
  });

/** A `<div>` for the title and the description. Its end padding is the corner button's room. */
export const DialogHeader = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof header> = {}) =>
  Style.on(h, "div", header, { override: options.style });

/** The `<h2>` that names the dialog. */
export const DialogTitle = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "title">,
  options: Recipe.Options<typeof title> = {},
) => Style.on(h, "h2", title, { override: options.style, part: dialog.title });

/** The `<p>` that describes the dialog. */
export const DialogDescription = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "description">,
  options: Recipe.Options<typeof description> = {},
) => Style.on(h, "p", description, { override: options.style, part: dialog.description });

/** A `<div>` for the actions, at the popup's end. */
export const DialogFooter = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof footer> = {}) =>
  Style.on(h, "div", footer, { override: options.style });

/** A quiet button with a cross in the popup's corner, named `label`. */
export const DialogClose = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "close">,
  options: { readonly label?: string | undefined } = {},
) =>
  dialog
    .close(Button(h, { variant: "ghost", size: "sm", icon: "only", style: corner }))
    .attr("aria-label", options.label ?? "Close")
    .children(Cross(h));

/**
 * The whole dialog: chain the popup's children on it, and it draws the portal, the backdrop and
 * the viewport around the popup and a close button in its corner. `undefined` while the dialog
 * is closed. Compose the elements above yourself for another anatomy.
 */
export const DialogContent = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<
    DialogParts,
    "portal" | "backdrop" | "viewport" | "popup" | "close" | "transitionStatus"
  >,
  options: DialogPopupOptions & {
    /** The name of the corner button. `"Close"` when left out, and `null` draws none. */
    readonly closeLabel?: string | null | undefined;
  } = {},
) => {
  const portal = dialog.portal(h.div);

  if (portal === undefined) return undefined;

  return Style.on(h, "div", popup, {
    props: popupProps(dialog, options),
    override: options.style,
    part: dialog.popup,
    wrap: (drawn) =>
      portal.children(
        DialogBackdrop(h, dialog),
        DialogViewport(h, dialog).children(
          drawn.children(
            options.closeLabel !== null &&
              DialogClose(h, dialog, { label: options.closeLabel ?? undefined }),
          ),
        ),
      ),
  });
};
