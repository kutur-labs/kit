// The theme's Dialog and DialogTrigger as an app uses them.
import type { Same } from "./same.ts";
import type { Dialog as UiDialog, DialogTrigger as UiDialogTrigger } from "@effect/ui-kit";
import type { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { Dialog, DialogTrigger } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  wide: { maxInlineSize: "32rem" },
  lifted: { translate: "0 -1rem" },
});

// The themed function takes what `Dialog` takes, for the app's message.
export const sameArguments: Same<
  Parameters<typeof Dialog<"Opened" | "Closed">>,
  Parameters<typeof UiDialog<"Opened" | "Closed">>
> = true;

// What `DialogTrigger` is assignable to, the themed one is too.
export const sameTrigger: typeof UiDialogTrigger = DialogTrigger;

// One layer for the dialog and its detached trigger, with a state function on a part.
const layer = {
  trigger: (state) => state.popupOpen && styles.lifted,
  popup: (state) => [styles.wide, state.nestedDialogOpen && styles.lifted],
} satisfies DialogStyle.Styles;

export const restyled = Dialog.restyle(layer);

export const restyledTrigger: typeof UiDialogTrigger = DialogTrigger.restyle(layer);
