// A page with a ToastProvider whose toasts the drawn elements draw, and the buttons below it that
// send it toasts. The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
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
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: { display: "flex", gap: space.x2, paddingBlock: space.x6, paddingInline: space.x6 },
});

// effect/ui/kit exports the Schema of a toast and no constructor for what its provider takes.
const Request = UiSchema.TaggedEnum({ RequestedAdd: { toast: ToastData } });

const SendMessage = UiSchema.TaggedEnum({ PressedSave: {}, PressedFail: {} });

// The buttons are below the provider, where a toast is sent from.
const Send = Html.component({
  name: "Send",
  model: Schema.Struct({ saves: Schema.Int }),
  message: SendMessage,
}).make({
  init: () => ({ saves: 0 }),
  update: {
    // Each save is a toast of its own, which leaves after the provider's timeout.
    PressedSave: ($) =>
      $.evolve({ saves: (saves) => saves + 1 }).send(
        ToastProvider,
        Request.RequestedAdd({
          toast: {
            id: `saved-${$.model.saves}`,
            title: "Draft saved",
            description: `Version ${$.model.saves + 1} is in the history.`,
          },
        }),
      ),
    // One toast, however often the save fails: it stays until closed.
    PressedFail: ($) =>
      $.send(
        ToastProvider,
        Request.RequestedAdd({
          toast: { id: "failed", title: "The draft could not be saved", type: "error", timeout: 0 },
        }),
      ),
  },
  view: (h) =>
    h.div
      .attrs(stylex.attrs(s.page))
      .children(
        Button(h, { onPress: SendMessage.PressedSave() }).children("Save"),
        Button(h, { onPress: SendMessage.PressedFail() }).children("Fail to save"),
      ),
});

const Message = UiSchema.TaggedEnum({ Retried: {} });

export const Notices = Html.component({
  name: "Notices",
  props: Schema.Struct({ timeout: Schema.optional(Schema.Finite) }),
  model: Schema.Struct({ retries: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ retries: 0 }),
  update: { Retried: ($) => $.evolve({ retries: (retries) => retries + 1 }) },
  view: (h, model) =>
    ToastProvider(h, {
      props: { timeout: h.props.timeout },
      onEmit: { Dismissed: () => undefined },
      view: (stack) =>
        h.main.children(
          Send(h, {}),
          h.output.children(`Retried ${model.retries}`),
          ToastViewport(h, stack).children(
            stack.toasts.map((toast) =>
              ToastRoot(h, stack, toast).children(
                ToastContent(h, stack, toast).children(
                  ToastTitle(h, stack, toast).children(toast.title),
                  toast.description !== undefined &&
                    ToastDescription(h, stack, toast).children(toast.description),
                  toast.type === "error" &&
                    ToastAction(h, stack, toast, { onPress: Message.Retried() }).children("Retry"),
                  ToastClose(h, stack, toast),
                ),
              ),
            ),
          ),
        ),
    }),
});
