// expect: Property 'isOpen' does not exist on type 'PopupState'.
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, {
  popup: (state) => (state.isOpen ? s.open : null),
});
