// AlertDialog: a Dialog that asks a question and stays until it is answered. It draws no corner
// button: the answers are the way out, and Escape.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";
import type * as UiAlertDialog from "effect/ui/kit/AlertDialog";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import {
  backdrop,
  description,
  footer,
  header,
  popup,
  title,
  viewport,
} from "./alert-dialog.css.ts";

// The component itself is effect/ui/kit's. `DialogTrigger` from `./dialog` opens it from
// elsewhere.
export { AlertDialog } from "effect/ui/kit/AlertDialog";

/** What `AlertDialog`'s view gets: a Dialog's parts, and its state as plain values. */
export type AlertDialogParts = UiAlertDialog.AlertDialogParts;

/** The dimmed layer behind the popup. A press on it does not close an alert dialog. */
export const AlertDialogBackdrop = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialogParts, "backdrop" | "transitionStatus">,
  options: Recipe.Options<typeof backdrop, "away"> = {},
) =>
  Style.on(h, "div", backdrop, {
    props: { away: alertDialog.transitionStatus !== null },
    override: options.style,
    part: alertDialog.backdrop,
  });

/** The layer that centres the popup on the page. */
export const AlertDialogViewport = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialogParts, "viewport">,
  options: Recipe.Options<typeof viewport> = {},
) => Style.on(h, "div", viewport, { override: options.style, part: alertDialog.viewport });

/** The name of a width of `AlertDialogPopup`: 24, 32 or 44rem at most. */
export type AlertDialogWidth = NonNullable<Recipe.Props<typeof popup>["width"]>;

/**
 * What `AlertDialogPopup` and `AlertDialogContent` take: `width`, `sm` when left out, and an
 * override. The popup scrolls, so `overflow` stays its own.
 */
export type AlertDialogPopupOptions = Recipe.Options<typeof popup, "away">;

// What the kit's state is to the popup's recipe, for the popup alone and in its portal.
const popupProps = (
  alertDialog: Pick<AlertDialogParts, "transitionStatus">,
  options: AlertDialogPopupOptions,
) => ({
  width: options.width,
  away: alertDialog.transitionStatus !== null,
});

/** The panel, as a Dialog's: it fades and grows in and leaves faster. */
export const AlertDialogPopup = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialogParts, "popup" | "transitionStatus">,
  options: AlertDialogPopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(alertDialog, options),
    override: options.style,
    part: alertDialog.popup,
  });

/** A `<div>` for the title and the description. */
export const AlertDialogHeader = <Msg>(
  h: Html.H<Msg>,
  options: Recipe.Options<typeof header> = {},
) => Style.on(h, "div", header, { override: options.style });

/** The `<h2>` that asks the question. */
export const AlertDialogTitle = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialogParts, "title">,
  options: Recipe.Options<typeof title> = {},
) => Style.on(h, "h2", title, { override: options.style, part: alertDialog.title });

/** The `<p>` that says what the answer changes. */
export const AlertDialogDescription = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<AlertDialogParts, "description">,
  options: Recipe.Options<typeof description> = {},
) => Style.on(h, "p", description, { override: options.style, part: alertDialog.description });

/**
 * A `<div>` for the answers, the main one last. Put `alertDialog.close` on the one that loses
 * nothing, and `alertDialog.initialFocus` on it too, so a stray Enter keeps the user's work.
 */
export const AlertDialogFooter = <Msg>(
  h: Html.H<Msg>,
  options: Recipe.Options<typeof footer> = {},
) => Style.on(h, "div", footer, { override: options.style });

/**
 * The whole alert dialog: chain the popup's children on it, and it draws the portal, the
 * backdrop and the viewport around the popup. `undefined` while the dialog is closed.
 */
export const AlertDialogContent = <Msg>(
  h: Html.H<Msg>,
  alertDialog: Pick<
    AlertDialogParts,
    "portal" | "backdrop" | "viewport" | "popup" | "transitionStatus"
  >,
  options: AlertDialogPopupOptions = {},
) => {
  const portal = alertDialog.portal(h.div);

  if (portal === undefined) return undefined;

  return Style.on(h, "div", popup, {
    props: popupProps(alertDialog, options),
    override: options.style,
    part: alertDialog.popup,
    wrap: (drawn) =>
      portal.children(
        AlertDialogBackdrop(h, alertDialog),
        AlertDialogViewport(h, alertDialog).children(drawn),
      ),
  });
};
