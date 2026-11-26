// expect: "This part has one class in every state, so pass its styles, not a function of state."
import { Dialog } from "@effect/ui-kit";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

export const x = DialogStyle.styled(Dialog, {
  title: (state) => (state.open ? s.open : null),
});
