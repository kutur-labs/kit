// The Toast page: notices stacked in the corner, which spread under the pointer, with an action,
// a close button, and an error that stays.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { text } from "@kutur-kit/effect-ui-stylex/looks";
import {
  ToastAction,
  ToastClose,
  ToastContent,
  ToastData,
  ToastDescription,
  ToastProvider,
  ToastRoot,
  ToastTitle,
  ToastViewport,
} from "@kutur-kit/effect-ui-stylex/toast";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack } from "../kit.ts";

// effect/ui/kit exports the Schema of a toast and no constructor for what its provider takes.
const ToastRequest = UiSchema.TaggedEnum({ RequestedAdd: { toast: ToastData } });

const ToastButtonsMessage = UiSchema.TaggedEnum({
  PressedSave: {},
  PressedArchive: {},
  PressedFail: {},
});

// The buttons are a component below the provider, which is where a toast is sent from: its
// `update` sends to effect/ui/kit's own `ToastProvider`.
const ToastButtons = Html.component({
  name: "ToastButtons",
  model: Schema.Struct({ sent: Schema.Int }),
  message: ToastButtonsMessage,
}).make({
  init: () => ({ sent: 0 }),
  update: {
    PressedSave: ($) =>
      $.evolve({ sent: (sent) => sent + 1 }).send(
        ToastProvider,
        ToastRequest.RequestedAdd({
          toast: {
            id: `saved-${$.model.sent}`,
            title: "Draft saved",
            description: `Version ${$.model.sent + 1} is in the history.`,
          },
        }),
      ),
    PressedArchive: ($) =>
      $.evolve({ sent: (sent) => sent + 1 }).send(
        ToastProvider,
        ToastRequest.RequestedAdd({
          toast: { id: `archived-${$.model.sent}`, title: "Project archived", type: "undo" },
        }),
      ),
    // One toast, however often the save fails: it stays until it is closed.
    PressedFail: ($) =>
      $.send(
        ToastProvider,
        ToastRequest.RequestedAdd({
          toast: {
            id: "failed",
            title: "The draft could not be saved",
            description: "The server did not answer.",
            type: "error",
            timeout: 0,
          },
        }),
      ),
  },
  view: (h) =>
    row(h).children(
      Button(h, { onPress: ToastButtonsMessage.PressedSave() }).children("Save draft"),
      Button(h, { onPress: ToastButtonsMessage.PressedArchive() }).children("Archive"),
      Button(h, { tone: "danger", onPress: ToastButtonsMessage.PressedFail() }).children(
        "Fail to save",
      ),
    ),
});

const ToastPageMessage = UiSchema.TaggedEnum({ Retried: {}, Undone: {} });

/** Toast's page. */
export const ToastPage = Html.component({
  name: "ToastPage",
  model: Schema.Struct({ retries: Schema.Int, undone: Schema.Int }),
  message: ToastPageMessage,
}).make({
  init: () => ({ retries: 0, undone: 0 }),

  update: {
    Retried: ($) => $.evolve({ retries: (retries) => retries + 1 }),
    Undone: ($) => $.evolve({ undone: (undone) => undone + 1 }),
  },

  view: (h, model) =>
    ToastProvider(h, {
      props: {},
      onEmit: { Dismissed: () => undefined },
      view: (toasts) =>
        stack(h).children(
          pageHeader(h, {
            eyebrow: "@kutur-kit/effect-ui-stylex/toast",
            title: "Toast",
            lead: "Brief notices in the corner at the end of the screen, the newest in front. At rest they lie stacked; under the pointer or the keyboard they spread into a column and their timers wait.",
          }),

          section(
            h,
            {
              id: "demo",
              heading: "Notices",
              caption:
                "Send a few: each rises into the stack and leaves after five seconds. An error stays until it is closed, and has an action of its own. F6 moves the keyboard into the stack.",
              code: "ToastRoot(h, toasts, toast).children(ToastContent(h, toasts, toast).children(ToastTitle(…), ToastDescription(…), ToastClose(…)))",
            },
            ToastButtons(h, {}),
            h.output
              .attrs(stylex.attrs(text.muted))
              .children(`Retried ${model.retries} · Undone ${model.undone}`),
          ),

          ToastViewport(h, toasts).children(
            toasts.toasts.map((toast) =>
              ToastRoot(h, toasts, toast).children(
                ToastContent(h, toasts, toast).children(
                  ToastTitle(h, toasts, toast).children(toast.title),
                  toast.description !== undefined &&
                    ToastDescription(h, toasts, toast).children(toast.description),
                  toast.type === "error" &&
                    ToastAction(h, toasts, toast, { onPress: ToastPageMessage.Retried() }).children(
                      "Retry",
                    ),
                  toast.type === "undo" &&
                    ToastAction(h, toasts, toast, { onPress: ToastPageMessage.Undone() }).children(
                      "Undo",
                    ),
                  ToastClose(h, toasts, toast),
                ),
              ),
            ),
          ),
        ),
    }),
});
