// The theme's AlertDialog as an app uses it.
import type { AlertDialog as UiAlertDialog } from "@effect/ui-kit";
import type { AlertDialogStyle } from "@kutur-kit/effect-ui-stylex";

import { AlertDialog } from "@kutur-kit/effect-ui-stylex-theme/alert-dialog";
import { Dialog } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  narrow: { maxInlineSize: "20rem" },
  lifted: { translate: "0 -1rem" },
});

// What `AlertDialog` is assignable to, the themed one is too.
export const sameCall: typeof UiAlertDialog = AlertDialog;

// One layer for an alert dialog and a dialog, with a state function on a part.
const layer = {
  popup: (state) => [styles.narrow, state.nestedDialogOpen && styles.lifted],
} satisfies AlertDialogStyle.Styles;

export const restyled: typeof UiAlertDialog = AlertDialog.restyle(layer);

export const restyledDialog = Dialog.restyle(layer);
