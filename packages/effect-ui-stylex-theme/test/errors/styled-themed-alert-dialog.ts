// expect: "styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before."
import { AlertDialogStyle } from "@kutur-kit/effect-ui-stylex";
import { Dialog } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { maxInlineSize: "32rem" } });

// The theme's Dialog has the call shape of an AlertDialog, and is already styled: an alert dialog
// is the theme's AlertDialog, and its layers go through AlertDialog.restyle.
export const Wide = AlertDialogStyle.styled(Dialog, { popup: styles.wide });
