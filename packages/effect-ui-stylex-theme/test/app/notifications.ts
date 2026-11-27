// A page with the theme's ToastProvider, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { ToastData, ToastProvider as UiToastProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { ToastProvider } from "@kutur-kit/effect-ui-stylex-theme/toast";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  // The font is set around the viewport too, which inherits it in the top layer.
  app: {
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  page: {
    display: "flex",
    alignItems: "flex-start",
    gap: space.sm,
    minBlockSize: "20rem",
    padding: space.lg,
  },
});

// @effect/ui-kit exports the Schema of a toast, and no constructor for what its provider receives.
const ToastRequest = UiSchema.TaggedEnum({ RequestedAdd: { toast: ToastData } });

const EditorMessage = UiSchema.TaggedEnum({ PressedSave: {}, PressedPublish: {} });

// A component below the provider sends to @effect/ui-kit's own `ToastProvider`. The toasts stay
// until closed, so a test reads them at rest.
const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({ saves: Schema.Finite }),
  message: EditorMessage,
}).make({
  init: () => ({ saves: 0 }),
  update: {
    PressedSave: ($) =>
      $.evolve({ saves: $.model.saves + 1 }).send(
        UiToastProvider,
        ToastRequest.RequestedAdd({
          toast: {
            id: `saved-${$.model.saves}`,
            title: `Saved draft ${$.model.saves + 1}`,
            description: "Every change is in the draft.",
            timeout: 0,
          },
        }),
      ),
    PressedPublish: ($) =>
      $.send(
        UiToastProvider,
        ToastRequest.RequestedAdd({
          toast: { id: "publish", title: "Could not publish", type: "error", timeout: 0 },
        }),
      ),
  },
  view: (h) =>
    h.main
      .class(sx(styles.page))
      .children(
        Button(h, { onPress: EditorMessage.PressedSave() }).children("Save"),
        Button(h, { onPress: EditorMessage.PressedPublish() }).children("Publish"),
      ),
});

const NotificationsMessage = UiSchema.TaggedEnum({ PressedUndo: {} });

export const Notifications = Html.component({
  name: "Notifications",
  model: Schema.Null,
  message: NotificationsMessage,
}).make({
  init: () => null,
  update: { PressedUndo: ($) => $.model },
  view: (h) =>
    ToastProvider(h, {
      props: {},
      onEmit: { Dismissed: () => undefined },
      view: (stack) =>
        h.div
          .class(sx(styles.app))
          .children(
            Editor(h, {}),
            stack
              .viewport(h.div.attr("aria-label", "Notifications"))
              .children(
                stack.toasts.map((toast) =>
                  stack
                    .root({ element: h.div, toast })
                    .children(
                      stack
                        .content({ element: h.div, toast })
                        .children(
                          stack.title({ element: h.strong, toast }).children(toast.title),
                          toast.description !== undefined &&
                            stack.description({ element: h.p, toast }).children(toast.description),
                          toast.type !== "error" &&
                            stack
                              .action({ element: h.button, toast })
                              .on("click", NotificationsMessage.PressedUndo())
                              .children("Undo"),
                          stack
                            .close({ element: h.button.attr("aria-label", "Dismiss"), toast })
                            .children(ToastProvider.closeIcon(h)),
                        ),
                    ),
                ),
              ),
          ),
    }),
});
