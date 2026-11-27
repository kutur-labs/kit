// @effect/ui-kit's Dialog and DialogTrigger, styled by the theme, with `restyle` and `closeButton`.
import { Dialog as UiDialog, DialogTrigger as UiDialogTrigger } from "@effect/ui-kit/Dialog";
import { DialogStyle, type Styled } from "@kutur-kit/effect-ui-stylex";

import { closeButton, look } from "./internal/dialog-look.ts";
import { themed } from "./internal/themed.ts";

// The look is in internal/dialog-look.ts, which AlertDialog and Drawer draw from too.

// `Dialog`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiDialog<Msg, RV, RF>>[0],
  options: Parameters<typeof UiDialog<Msg, RV, RF>>[1],
) => ReturnType<typeof UiDialog<Msg, RV, RF>>;

// `Styled`, as a view function's: an AlertDialog has this call shape, and the mark is what keeps
// `AlertDialogStyle.styled` from taking the themed Dialog.
const restyle = <const List extends ReadonlyArray<DialogStyle.Styles>>(
  ...layers: DialogStyle.Layers<List, [typeof look]>
): Styled<Call> => DialogStyle.styled(UiDialog, look, ...layers);

const restyleTrigger = <const List extends ReadonlyArray<DialogStyle.Styles>>(
  ...layers: DialogStyle.Layers<List, [typeof look]>
): Styled<typeof UiDialogTrigger> => DialogStyle.styledTrigger(UiDialogTrigger, look, ...layers);

/**
 * @effect/ui-kit's `Dialog`, styled by the theme: call it in a view as you would `Dialog`, and
 * keep `Dialog` from `@effect/ui-kit` for what names the component, such as a Scene's
 * `givenChild`. The popup and the backdrop fade in and out, and @effect/ui-kit closes the dialog
 * when the popup's transition ends.
 */
export const Dialog = themed(restyle, {
  /**
   * A quiet button with an X, in the popup's top corner at its end: pass it to `dialog.close` and
   * name it, as `dialog.close(Dialog.closeButton(h)).attr("aria-label", "Close")`. It sets the
   * button's class, so a `.class(...)` of yours on it replaces its look.
   */
  closeButton,
});

/**
 * @effect/ui-kit's `DialogTrigger`, the button that opens a dialog drawn somewhere else, with the
 * look of the themed dialog's own trigger: call it as you would `DialogTrigger`. Its `restyle`
 * takes the styles objects `Dialog.restyle` takes and reads their `trigger`.
 */
export const DialogTrigger = themed(restyleTrigger, {});
