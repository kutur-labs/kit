// The README's Dialog, as an app writes it: compiles only while `DialogStyle.styled` keeps
// `Dialog`'s call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Dialog, DialogTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  backdrop: { backgroundColor: "rgb(0 0 0 / 0.4)", transitionProperty: "opacity" },
  viewport: { display: "grid", placeItems: "center" },
  popup: {
    padding: 24,
    backgroundColor: "white",
    transitionProperty: "opacity, scale",
    scale: "calc(1 - 0.05 * var(--nested-dialogs))",
  },
  hidden: { opacity: 0 },
  title: { fontSize: 20 },
  button: { paddingInline: 16 },
  pressed: { fontWeight: 700 },
});

const look = {
  trigger: (state) => [styles.button, state.popupOpen && styles.pressed],
  backdrop: (state) => [styles.backdrop, state.transitionStatus !== null && styles.hidden],
  viewport: styles.viewport,
  popup: (state) => [styles.popup, state.transitionStatus !== null && styles.hidden],
  title: styles.title,
  close: styles.button,
} satisfies DialogStyle.Styles;

const Confirm = DialogStyle.styled(Dialog, look);

// A trigger drawn somewhere else takes the same styles object and reads its `trigger`.
const Opener = DialogStyle.styledTrigger(DialogTrigger, look);

// What `DialogTrigger` is assignable to, the styled one is too.
export const sameCall: typeof DialogTrigger = Opener;

const PageMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: PageMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
  },
  view: (h, model) =>
    Confirm(h, {
      props: { open: model.confirming },
      onEmit: {
        RequestedOpen: () => PageMessage.RequestedOpen(),
        RequestedClose: () => PageMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.div(
          dialog.trigger(h.button).children("Delete"),
          // The detached trigger's message is a function of the press, or the message itself.
          Opener(h, {
            props: { open: model.confirming },
            onPress: () => PageMessage.RequestedOpen(),
          })
            .class("toolbar")
            .children("Delete"),
          Opener(h, {
            props: { open: model.confirming },
            element: h.button.attr("form", "project"),
            onPress: PageMessage.RequestedOpen(),
          }),
          // The optional parts stay optional, and the parts this package passes through stay.
          dialog
            .portal(h.dialog)
            ?.children(
              dialog.backdrop(h.div),
              dialog
                .viewport(h.div)
                .children(
                  dialog
                    .popup(h.div)
                    .children(
                      dialog.title(h.h2).children("Delete the project?"),
                      dialog.description(h.p).children("This cannot be undone."),
                      dialog.close(dialog.initialFocus(h.button)).children("Cancel"),
                      dialog.open ? "Open" : "Closed",
                    ),
                ),
            ),
        ),
    }),
});

// `Dialog` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Dialog, {
  model: Dialog.init({ open: true }).model,
  props: { open: true },
});
