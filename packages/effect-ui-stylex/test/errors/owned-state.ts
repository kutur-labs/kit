// expect: "@effect/ui-kit sets pointerEvents inline on this part. It is set only while the dialog is closed or closing, so a class value would apply only while it is open. Lay out the popup with the viewport and style the popup."
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, {
  viewport: (state) => [s.tinted, state.open && s.clickable],
});
