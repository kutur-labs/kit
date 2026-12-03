// AlertDialog: a dialog that asks a question and stays until it is answered. It has no corner
// button, and focus starts on the answer that loses nothing.

import type { Html } from "effect/ui/html";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kutur-kit/effect-ui-stylex/alert-dialog";
import { Button } from "@kutur-kit/effect-ui-stylex/button";

export const Discard = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ asked: Msg; kept: Msg; discarded: Msg }>,
) =>
  AlertDialog(h, {
    props: { open },
    onEmit: {
      RequestedOpen: () => on.asked,
      RequestedClose: () => on.kept,
      Settled: () => undefined,
    },
    view: (alertDialog) =>
      h.div.children(
        alertDialog.trigger(Button(h, { active: alertDialog.open })).children("Discard draft…"),
        AlertDialogContent(h, alertDialog)?.children(
          AlertDialogHeader(h).children(
            AlertDialogTitle(h, alertDialog).children("Discard this draft?"),
            AlertDialogDescription(h, alertDialog).children("Its changes are not saved."),
          ),
          AlertDialogFooter(h).children(
            alertDialog.initialFocus(alertDialog.close(Button(h))).children("Keep editing"),
            Button(h, { variant: "solid", tone: "danger", onPress: on.discarded }).children(
              "Discard",
            ),
          ),
        ),
      ),
  });
