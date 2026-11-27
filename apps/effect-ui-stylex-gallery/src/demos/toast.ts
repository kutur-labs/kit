import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { ToastData, ToastProvider as UiToastProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { ToastProvider } from "@kutur-kit/effect-ui-stylex-theme/toast";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, sections } from "../demo.ts";

const styles = stylex.create({
  // The buttons over the line that counts the retries.
  demo: { display: "grid", justifyItems: "center", gap: space.md },
  actions: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: space.sm },
  // Tabular digits keep the line still as the count grows.
  status: { color: color.muted, fontSize: fontSize.sm, fontVariantNumeric: "tabular-nums" },
});

// @effect/ui-kit exports the Schema of a toast, and no constructor for what its provider receives.
const ToastRequest = UiSchema.TaggedEnum({ RequestedAdd: { toast: ToastData } });

const SaveButtonsMessage = UiSchema.TaggedEnum({ PressedSave: {}, PressedFail: {} });

// The buttons are a component below the provider, which is where a toast is sent from: its
// `update` sends to @effect/ui-kit's own `ToastProvider`.
const SaveButtons = Html.component({
  name: "SaveButtons",
  model: Schema.Struct({ saves: Schema.Int }),
  message: SaveButtonsMessage,
}).make({
  init: () => ({ saves: 0 }),
  update: {
    // Each save is a toast of its own, which leaves after the provider's five seconds.
    PressedSave: ($) =>
      $.evolve({ saves: (saves) => saves + 1 }).send(
        UiToastProvider,
        ToastRequest.RequestedAdd({
          toast: {
            id: `saved-${$.model.saves}`,
            title: "Draft saved",
            description: "Every change is in the draft.",
          },
        }),
      ),
    // One toast, however often the save fails: it stays until closed.
    PressedFail: ($) =>
      $.send(
        UiToastProvider,
        ToastRequest.RequestedAdd({
          toast: {
            id: "failed",
            title: "The draft could not be saved",
            type: "error",
            timeout: 0,
          },
        }),
      ),
  },
  view: (h) =>
    h.div
      .class(sx(styles.actions))
      .children(
        Button(h, { onPress: SaveButtonsMessage.PressedSave() }).children("Save"),
        Button(h, { onPress: SaveButtonsMessage.PressedFail() }).children("Fail to save"),
      ),
});

const ToastDemoMessage = UiSchema.TaggedEnum({ PressedRetry: {} });

const ToastDemo = Html.component({
  name: "ToastDemo",
  model: Schema.Struct({ retries: Schema.Int }),
  message: ToastDemoMessage,
}).make({
  init: () => ({ retries: 0 }),
  update: {
    PressedRetry: ($) => $.evolve({ retries: (retries) => retries + 1 }),
  },
  view: (h, model) =>
    ToastProvider(h, {
      props: {},
      onEmit: { Dismissed: () => undefined },
      view: (stack) =>
        h.div.children(
          sections(h).children(
            canvas(h, "demo").children(
              h.div.class(sx(styles.demo)).children(
                SaveButtons(h, {}),
                h.output
                  .class(sx(styles.status))
                  .attr("hidden", model.retries === 0 ? "" : undefined)
                  .children(`Retried ${model.retries}`),
              ),
            ),
          ),
          // The stack is drawn in the top layer, in the corner at the end of the page's last
          // line, and inherits its font from here.
          stack.viewport(h.div.attr("aria-label", "Notifications")).children(
            stack.toasts.map((toast) =>
              stack.root({ element: h.div, toast }).children(
                stack.content({ element: h.div, toast }).children(
                  stack.title({ element: h.strong, toast }).children(toast.title),
                  toast.description !== undefined &&
                    stack.description({ element: h.p, toast }).children(toast.description),
                  // The message of an action goes to the component that draws it.
                  toast.type === "error" &&
                    stack
                      .action({ element: h.button, toast })
                      .on("click", ToastDemoMessage.PressedRetry())
                      .children("Retry"),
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

export const demo: Demo = {
  group: "Feedback",
  summary: "Brief notices stacked in a corner of the screen.",
  page: (h) => ToastDemo(h, {}),
};
