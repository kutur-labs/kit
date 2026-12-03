// Dialog: the elements of effect/ui/kit's Dialog, drawn. Each takes the view's `h` and the parts
// `Dialog` hands its view, applies its own part and returns the builder, for the caller to chain
// its children on.

import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Dialog from "effect/ui/kit/Dialog";

import * as stylex from "@stylexjs/stylex";

import { Cross } from "../design/icons.ts";
import { modal, modalWidths, motion, surface, text, type ModalWidth } from "../design/looks.ts";
import { Button } from "./button.ts";

// The component itself is effect/ui/kit's: its props, events, `Story.parts` and Scenes apply as
// its documentation says.
export { Dialog, DialogTrigger } from "effect/ui/kit/Dialog";

/** What `Dialog`'s view gets: its parts, and its state as plain values. */
export type DialogParts = Component.Headless.Parts<typeof Dialog.Dialog>;

/** The name of a width of `DialogPopup`: 24, 32 or 44rem at most. */
export type DialogWidth = ModalWidth;

// The backdrop covers the page, so a caller sets what it paints and nothing of its box: StyleX's
// allow-list form of a style prop.
type Paint = Readonly<{
  style?:
    | stylex.StyleXStyles<{ backgroundColor?: string; backdropFilter?: string; opacity?: number }>
    | undefined;
}>;

/** The dimmed layer behind the popup. `undefined` in a nested dialog. */
export const DialogBackdrop = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "backdrop" | "transitionStatus">,
  options: Paint = {},
) =>
  dialog.backdrop(
    h.div.attrs(
      stylex.attrs(
        surface.scrim,
        motion.pop,
        motion.slow,
        dialog.transitionStatus !== null && [motion.away, motion.unscaled],
        options.style,
      ),
    ),
  );

/** The layer that centres the popup on the page. */
export const DialogViewport = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "viewport">,
  options: Styled = {},
) => dialog.viewport(h.div.attrs(stylex.attrs(modal.viewport, options.style)));

/** What `DialogPopup` and `DialogContent` take. The popup scrolls, so `overflow` stays its own. */
export type DialogPopupOptions = Styled<Not<"overflow" | "overflowX" | "overflowY">> &
  Readonly<{
    /** `md` when left out. */
    width?: DialogWidth | undefined;
  }>;

/**
 * The panel. It fades and grows in and leaves faster, and effect/ui/kit closes the dialog when
 * its transition ends.
 */
export const DialogPopup = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "popup" | "transitionStatus">,
  options: DialogPopupOptions = {},
) =>
  dialog.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        surface.modal,
        motion.pop,
        motion.slow,
        modal.popup,
        modalWidths[options.width ?? "md"],
        dialog.transitionStatus !== null && motion.away,
        options.style,
      ),
    ),
  );

/** A `<div>` for the title and the description. Its end padding is the corner button's room. */
export const DialogHeader = <Msg>(h: Html.H<Msg>, options: Styled<Not<"paddingInline">> = {}) =>
  h.div.attrs(stylex.attrs(modal.header, modal.clear, options.style));

/** The `<h2>` that names the dialog. */
export const DialogTitle = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "title">,
  options: Styled = {},
) => dialog.title(h.h2.attrs(stylex.attrs(text.title, options.style)));

/** The `<p>` that describes the dialog. */
export const DialogDescription = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "description">,
  options: Styled = {},
) => dialog.description(h.p.attrs(stylex.attrs(text.muted, options.style)));

/** A `<div>` for the actions, at the popup's end. */
export const DialogFooter = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.div.attrs(stylex.attrs(modal.footer, options.style));

/** A quiet button with a cross in the popup's corner, named `label`. */
export const DialogClose = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "close">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  dialog
    .close(Button(h, { variant: "ghost", size: "sm", icon: "only", style: modal.corner }))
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
  options: DialogPopupOptions &
    Readonly<{
      /** The name of the corner button. `"Close"` when left out, and `null` draws none. */
      closeLabel?: string | null | undefined;
    }> = {},
) => {
  const portal = dialog.portal(h.div);

  if (portal === undefined) return undefined;

  // `forward` puts the caller's children on the popup, inside the portal this draws around it.
  return DialogPopup(h, dialog, options).forward((popup) =>
    portal.children(
      DialogBackdrop(h, dialog),
      DialogViewport(h, dialog).children(
        popup.children(
          options.closeLabel !== null &&
            DialogClose(h, dialog, { label: options.closeLabel ?? undefined }),
        ),
      ),
    ),
  );
};
