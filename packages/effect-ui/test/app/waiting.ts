// A page whose one button asks for a popup and is disabled by its own press, while what the popup
// shows is on its way. The button is the trigger of the component `of` names, turned off as the
// README's "A button that waits" says for it. The browser tests mount it.

import { AlertDialog } from "@kutur-kit/ui/alert-dialog";
import { Button } from "@kutur-kit/ui/button";
import { Dialog } from "@kutur-kit/ui/dialog";
import { Drawer } from "@kutur-kit/ui/drawer";
import { Menu } from "@kutur-kit/ui/menu";
import { Popover } from "@kutur-kit/ui/popover";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const Message = UiSchema.TaggedEnum({ Asked: {} });

export const triggered = ["AlertDialog", "Dialog", "Drawer", "Menu", "Popover"] as const;

export const Waiting = Html.component({
  name: "Waiting",
  props: Schema.Struct({ of: Schema.Literals(triggered) }),
  model: Schema.Struct({ asked: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ asked: 0 }),

  // Counts every request, so that one a disabled trigger lets through shows.
  update: { Asked: ($) => $.evolve({ asked: (asked) => asked + 1 }) },

  view: (h, model) => {
    const loading = model.asked > 0;
    const button = Button(h, { props: { disabled: loading, focusableWhenDisabled: true } });
    const props = { open: false };

    const onEmit = {
      RequestedOpen: () => Message.Asked(),
      RequestedClose: () => undefined,
      Settled: () => undefined,
    };

    const drawn = {
      AlertDialog: () =>
        AlertDialog(h, {
          props,
          onEmit,
          view: (alertDialog) => alertDialog.trigger(button.disabled(loading)).children("Open"),
        }),
      Dialog: () =>
        Dialog(h, {
          props,
          onEmit,
          view: (dialog) => dialog.trigger(button.disabled(loading)).children("Open"),
        }),
      Drawer: () =>
        Drawer(h, {
          props,
          onEmit: { ...onEmit, Snapped: () => undefined },
          view: (drawer) => drawer.trigger(button.disabled(loading)).children("Open"),
        }),
      Menu: () =>
        Menu(h, {
          props: { ...props, disabled: loading, items: [{ value: "rename", label: "Rename" }] },
          onEmit: {
            ...onEmit,
            Picked: () => undefined,
            Highlighted: () => undefined,
            RequestedQuery: () => undefined,
          },
          view: (menu) => menu.trigger({ element: button }).children("Open"),
        }),
      Popover: () =>
        Popover(h, {
          props,
          onEmit,
          view: (popover) =>
            popover.trigger({ element: button, disabled: loading }).children("Open"),
        }),
    };

    return h.main.children(drawn[h.props.of](), h.output.children(`Asked ${model.asked}`));
  },
});
