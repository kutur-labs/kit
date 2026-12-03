// AlertDialog: a Dialog that asks a question and stays until it is answered. Its parts are a
// Dialog's, so it is drawn with the Dialog's looks: the two read as one family. It draws no
// corner button: the answers are the way out, and Escape.

import type { ModalWidth } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Html from "effect/ui/html/Html";
import type * as AlertDialog from "effect/ui/kit/AlertDialog";

import * as stylex from "@stylexjs/stylex";

import { modal, modalWidths, motion, surface, text } from "../design/looks.ts";

// The component itself is effect/ui/kit's. `DialogTrigger` from `./dialog` opens it from
// elsewhere.
export { AlertDialog } from "effect/ui/kit/AlertDialog";

/** What `AlertDialog`'s view gets: a Dialog's parts, and its state as plain values. */
export type { AlertDialogParts } from "effect/ui/kit/AlertDialog";

/** The dimmed layer behind the popup. A press on it does not close an alert dialog. */
export const AlertDialogBackdrop = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialog.AlertDialogParts, "backdrop" | "transitionStatus">,
  options: Readonly<{
    style?:
      | stylex.StyleXStyles<{ backgroundColor?: string; backdropFilter?: string; opacity?: number }>
      | undefined;
  }> = {},
) =>
  alertDialog.backdrop(
    h.div.attrs(
      stylex.attrs(
        surface.scrim,
        motion.pop,
        motion.slow,
        alertDialog.transitionStatus !== null && [motion.away, motion.unscaled],
        options.style,
      ),
    ),
  );

/** The layer that centres the popup on the page. */
export const AlertDialogViewport = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialog.AlertDialogParts, "viewport">,
  options: Styled = {},
) => alertDialog.viewport(h.div.attrs(stylex.attrs(modal.viewport, options.style)));

/** What `AlertDialogPopup` and `AlertDialogContent` take. The popup scrolls, so `overflow` stays its own. */
export type AlertDialogPopupOptions = Styled<Not<"overflow" | "overflowX" | "overflowY">> &
  Readonly<{
    /** `sm` when left out: a question and its answers. */
    width?: ModalWidth | undefined;
  }>;

/** The panel, as a Dialog's: it fades and grows in and leaves faster. */
export const AlertDialogPopup = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialog.AlertDialogParts, "popup" | "transitionStatus">,
  options: AlertDialogPopupOptions = {},
) =>
  alertDialog.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        surface.modal,
        motion.pop,
        motion.slow,
        modal.popup,
        modalWidths[options.width ?? "sm"],
        alertDialog.transitionStatus !== null && motion.away,
        options.style,
      ),
    ),
  );

/** A `<div>` for the title and the description. */
export const AlertDialogHeader = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.div.attrs(stylex.attrs(modal.header, options.style));

/** The `<h2>` that asks the question. */
export const AlertDialogTitle = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialog.AlertDialogParts, "title">,
  options: Styled = {},
) => alertDialog.title(h.h2.attrs(stylex.attrs(text.title, options.style)));

/** The `<p>` that says what the answer changes. */
export const AlertDialogDescription = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialog.AlertDialogParts, "description">,
  options: Styled = {},
) => alertDialog.description(h.p.attrs(stylex.attrs(text.muted, options.style)));

/**
 * A `<div>` for the answers, the main one last. Put `alertDialog.close` on the one that loses
 * nothing, and `alertDialog.initialFocus` on it too, so a stray Enter keeps the user's work.
 */
export const AlertDialogFooter = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.div.attrs(stylex.attrs(modal.footer, options.style));

/**
 * The whole alert dialog: chain the popup's children on it, and it draws the portal, the
 * backdrop and the viewport around the popup. `undefined` while the dialog is closed.
 */
export const AlertDialogContent = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<
    AlertDialog.AlertDialogParts,
    "portal" | "backdrop" | "viewport" | "popup" | "transitionStatus"
  >,
  options: AlertDialogPopupOptions = {},
) => {
  const portal = alertDialog.portal(h.div);

  if (portal === undefined) return undefined;

  return AlertDialogPopup(h, alertDialog, options).forward((popup) =>
    portal.children(
      AlertDialogBackdrop(h, alertDialog),
      AlertDialogViewport(h, alertDialog).children(popup),
    ),
  );
};
