// A ToastProvider around an app's body, as an app writes it: compiles only while
// `ToastStyle.styled` keeps `ToastProvider`'s call shape and each part's own, and a component
// below still sends to @effect/ui-kit's own `ToastProvider`.
import { UiSchema } from "@effect/ui";
import { ToastData, ToastProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ToastStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  viewport: { inset: "auto 16px 16px auto", margin: 0, inlineSize: 320 },
  root: {
    position: "absolute",
    insetInlineEnd: 0,
    insetBlockEnd: 0,
    inlineSize: "100%",
    transitionProperty: "opacity, translate",
    translate: "0 calc(var(--toast-index) * -8px)",
  },
  expanded: { translate: "0 calc(var(--toast-offset-y) * -1)" },
  hidden: { opacity: 0 },
  failed: { borderColor: "red" },
  faded: { opacity: 0 },
  title: { fontWeight: 700 },
  close: { paddingInline: 8 },
});

const Toasts = ToastStyle.styled(ToastProvider, {
  viewport: styles.viewport,
  root: (state) => [
    styles.root,
    state.expanded && styles.expanded,
    (state.limited || state.transitionStatus !== null) && styles.hidden,
    state.type === "error" && styles.failed,
  ],
  content: (state) => [state.behind && !state.expanded && styles.faded],
  title: styles.title,
  close: styles.close,
});

const EditorMessage = UiSchema.TaggedEnum({ ClickedSave: {} });

// @effect/ui-kit exports the Schema of a toast, and no constructor for what its provider receives.
const ToastRequest = UiSchema.TaggedEnum({ RequestedAdd: { toast: ToastData } });

// A component below the provider sends to @effect/ui-kit's own `ToastProvider`.
const Editor = Html.component({
  name: "Editor",
  model: Schema.Null,
  message: EditorMessage,
}).make({
  init: () => null,
  update: {
    ClickedSave: ($) =>
      $.send(
        ToastProvider,
        ToastRequest.RequestedAdd({ toast: { id: "saved", title: "Saved", type: "success" } }),
      ),
  },
  view: (h) => h.button.on("click", EditorMessage.ClickedSave()).children("Save"),
});

// Two cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const AppMessage = UiSchema.TaggedEnum({
  DismissedToast: { id: Schema.String },
  ClickedUndo: { id: Schema.String },
});

export const App = Html.component({
  name: "App",
  model: Schema.Struct({ dismissed: Schema.Finite }),
  message: AppMessage,
}).make({
  init: () => ({ dismissed: 0 }),
  update: {
    DismissedToast: ($) => $.evolve({ dismissed: $.model.dismissed + 1 }),
    ClickedUndo: ($) => $.model,
  },
  view: (h) =>
    Toasts(h, {
      props: { limit: 3 },
      onEmit: { Dismissed: ({ id }) => AppMessage.DismissedToast({ id }) },
      view: (stack) =>
        h.div(
          Editor(h, {}),
          // The plain values of the parts object stay beside the parts.
          stack
            .viewport(h.div.attr("aria-label", stack.expanded ? "Toasts, open" : "Toasts"))
            .children(
              stack.toasts.map((toast) =>
                stack.root({ element: h.div, toast }).children(
                  stack.content({ element: h.div, toast }).children(
                    stack.title({ element: h.strong, toast }).children(toast.title),
                    stack.description({ element: h.p, toast }).children(toast.description),
                    // A part's result still chains, with the app's own message.
                    stack
                      .action({ element: h.button, toast })
                      .on("click", AppMessage.ClickedUndo({ id: toast.id }))
                      .children("Undo"),
                    stack.close({ element: h.button, toast }).class("close").children("Dismiss"),
                  ),
                ),
              ),
            ),
        ),
    }),
});
