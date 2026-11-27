// @effect/ui-kit's AlertDialog, styled by the theme, with `restyle` and `closeButton`.
import { AlertDialog as UiAlertDialog } from "@effect/ui-kit/AlertDialog";
import { AlertDialogStyle, type Styled } from "@kutur-kit/effect-ui-stylex";

import { closeButton, look } from "./internal/dialog-look.ts";
import { themed } from "./internal/themed.ts";

// An AlertDialog draws a Dialog's parts, so it takes the Dialog's look from
// internal/dialog-look.ts: the two look alike, and a layer for one fits the other.

const restyle = <const List extends ReadonlyArray<AlertDialogStyle.Styles>>(
  ...layers: AlertDialogStyle.Layers<List, [typeof look]>
): Styled<typeof UiAlertDialog> => AlertDialogStyle.styled(UiAlertDialog, look, ...layers);

/**
 * @effect/ui-kit's `AlertDialog`, styled by the theme as its `Dialog` is: call it in a view as
 * you would `AlertDialog`. Its `restyle` takes the styles objects `Dialog.restyle` takes, and the
 * themed `DialogTrigger` opens it with the same look.
 */
export const AlertDialog = themed(restyle, {
  /**
   * A quiet button with an X, in the popup's top corner at its end, as `Dialog.closeButton`:
   * `alertDialog.close(AlertDialog.closeButton(h)).attr("aria-label", "Close")`. It sets the
   * button's class, so a `.class(...)` of yours on it replaces its look.
   */
  closeButton,
});
