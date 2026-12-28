// An open popup whose one button answers it and is disabled by its own press, while the answer is
// on its way. The button sends its own message, as the README's "A button that waits" says for a
// button that would close the popup, or sits on the `close` part, which the README warns about.
// The browser tests mount it.

import { AlertDialog, AlertDialogContent, AlertDialogTitle } from "@kutur-kit/ui/alert-dialog";
import { Button } from "@kutur-kit/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@kutur-kit/ui/dialog";
import { Drawer, DrawerSheet, DrawerTitle } from "@kutur-kit/ui/drawer";
import { Popover, PopoverContent, PopoverTitle } from "@kutur-kit/ui/popover";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const Message = UiSchema.TaggedEnum({ Answered: {} });

export const closable = ["AlertDialog", "Dialog", "Drawer", "Popover"] as const;

export const Invited = Html.component({
  name: "Invited",
  props: Schema.Struct({ of: Schema.Literals(closable), onClose: Schema.Boolean }),
  model: Schema.Struct({ answered: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ answered: 0 }),

  // Counts every answer, so that one a disabled button lets through shows.
  update: { Answered: ($) => $.evolve({ answered: (answered) => answered + 1 }) },

  view: (h, model) => {
    const waiting = model.answered > 0;
    const pair = { disabled: waiting, focusableWhenDisabled: true };
    const own = Button(h, { props: pair, onPress: Message.Answered() }).children("Accept");
    const closing = Button(h, { props: pair }).disabled(waiting);
    const props = { open: true };

    const onEmit = {
      RequestedOpen: () => undefined,
      RequestedClose: () => Message.Answered(),
      Settled: () => undefined,
    };

    const drawn = {
      AlertDialog: () =>
        AlertDialog(h, {
          props,
          onEmit,
          view: (alertDialog) =>
            h.div.children(
              AlertDialogContent(h, alertDialog)?.children(
                AlertDialogTitle(h, alertDialog).children("Invitation"),
                h.props.onClose ? alertDialog.close(closing).children("Accept") : own,
              ),
            ),
        }),
      Dialog: () =>
        Dialog(h, {
          props,
          onEmit,
          view: (dialog) =>
            h.div.children(
              DialogContent(h, dialog)?.children(
                DialogTitle(h, dialog).children("Invitation"),
                h.props.onClose ? dialog.close(closing).children("Accept") : own,
              ),
            ),
        }),
      Drawer: () =>
        Drawer(h, {
          props,
          onEmit: { ...onEmit, Snapped: () => undefined },
          view: (drawer) =>
            h.div.children(
              DrawerSheet(h, drawer)?.children(
                DrawerTitle(h, drawer).children("Invitation"),
                h.props.onClose ? drawer.close(closing).children("Accept") : own,
              ),
            ),
        }),
      Popover: () =>
        Popover(h, {
          props,
          onEmit,
          // A popover opens beside its trigger, and stays hidden without one.
          view: (popover) =>
            h.div.children(
              popover.trigger({ element: Button(h) }).children("Invitation"),
              PopoverContent(h, popover)?.children(
                PopoverTitle(h, popover).children("Invitation"),
                h.props.onClose ? popover.close(closing).children("Accept") : own,
              ),
            ),
        }),
    };

    return h.main.children(drawn[h.props.of](), h.output.children(`Answered ${model.answered}`));
  },
});
