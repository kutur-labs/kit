// Another anatomy from the same elements: a panel that rises from the page's end over a blurred
// page, with no corner button. The app composes the drawn elements; the library has no Sheet.
import type { Html } from "effect/ui/html";

import {
  DialogBackdrop,
  DialogPopup,
  DialogViewport,
  type DialogParts,
} from "@kutur-kit/effect-ui/dialog";

import { below, blur, bottom, rested } from "./sheet.css.ts";

/** Chain the sheet's children on it. `undefined` while the dialog is closed. */
export const Sheet = <Msg>(h: Html.H<Msg>, dialog: DialogParts) =>
  dialog.portal(h.div)?.children(
    DialogBackdrop(h, dialog, { style: blur }),
    DialogViewport(h, dialog, { style: bottom }).children(
      // A state of the app's own is a choice between two overrides, made in the view.
      DialogPopup(h, dialog, { style: dialog.transitionStatus === null ? rested : below }),
    ),
  );
