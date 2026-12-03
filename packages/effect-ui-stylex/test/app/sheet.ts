// Another anatomy from the same elements: a panel that rises from the page's end over a blurred
// page, with no corner button. The app composes the drawn elements; the library has no Sheet.
import type { Html } from "effect/ui/html";

import {
  DialogBackdrop,
  DialogPopup,
  DialogViewport,
  type DialogParts,
} from "@kutur-kit/effect-ui-stylex/dialog";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({
  blur: { backdropFilter: "blur(6px)" },
  bottom: { placeItems: "end center", paddingBlock: 0, paddingInline: 0 },
  sheet: { maxInlineSize: "none", borderEndStartRadius: 0, borderEndEndRadius: 0 },
  // The sheet slides where the dialog grows: its own first frame and exit, after the library's.
  moves: { transitionProperty: "translate" },
  below: { translate: "0 100%", scale: "none", opacity: 1 },
});

/** Chain the sheet's children on it. `undefined` while the dialog is closed. */
export const Sheet = <Msg>(h: Html.H<Msg>, dialog: DialogParts) =>
  dialog.portal(h.div)?.children(
    DialogBackdrop(h, dialog, { style: s.blur }),
    DialogViewport(h, dialog, { style: s.bottom }).children(
      DialogPopup(h, dialog, {
        style: [s.sheet, s.moves, dialog.transitionStatus !== null && s.below],
      }),
    ),
  );
