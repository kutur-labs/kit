// expect: "styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before."
import { Dialog } from "@effect/ui-kit";
import { AlertDialogStyle, DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { s } from "./_styles.ts";

const Base = DialogStyle.styled(Dialog, { popup: s.base });

// An AlertDialog is a function with a Dialog's call shape, which a styled Dialog has too.
export const x = AlertDialogStyle.styled(Base, { popup: s.inline });
