// Dialog: a modal panel over a scrim. `DialogContent` draws the portal, the backdrop and a close
// button around the popup, and is `undefined` while the dialog is closed.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui-stylex/dialog";

export const Rename = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg; saved: Msg }>,
) =>
  Dialog(h, {
    props: { open },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Settled: () => undefined,
    },
    view: (dialog) =>
      h.div.children(
        dialog.trigger(Button(h, { active: dialog.open })).children("Rename…"),
        DialogContent(h, dialog, { width: "sm" })?.children(
          DialogHeader(h).children(
            DialogTitle(h, dialog).children("Rename the project"),
            DialogDescription(h, dialog).children("Its address changes with its name."),
          ),
          DialogFooter(h).children(
            dialog.close(Button(h)).children("Cancel"),
            Button(h, { variant: "solid", onPress: on.saved }).children("Rename"),
          ),
        ),
      ),
  });
