// An AlertDialog beside a Dialog, as an app writes them: compiles only while
// `AlertDialogStyle.styled` keeps `AlertDialog`'s call shape and each part's own, and one styles
// object fits both namespaces.
import { UiSchema } from "@effect/ui";
import { AlertDialog, Dialog, DialogTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { AlertDialogStyle, DialogStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  button: { paddingInline: 16 },
  pressed: { fontWeight: 700 },
  backdrop: { backgroundColor: "rgb(0 0 0 / 0.5)", transitionProperty: "opacity" },
  faded: { opacity: 0 },
  viewport: { display: "grid", placeItems: "center" },
  popup: { padding: 24 },
  title: { fontSize: 20 },
});

const look = {
  trigger: (state) => [styles.button, state.popupOpen && styles.pressed],
  backdrop: (state) => [styles.backdrop, state.transitionStatus !== null && styles.faded],
  viewport: styles.viewport,
  popup: (state) => [styles.popup, state.transitionStatus !== null && styles.faded],
  title: styles.title,
  close: styles.button,
} satisfies AlertDialogStyle.Styles;

const Discard = AlertDialogStyle.styled(AlertDialog, look);

// The same styles object styles a Dialog, and the DialogTrigger that opens either.
export const Confirm = DialogStyle.styled(Dialog, look);

const Opener = DialogStyle.styledTrigger(DialogTrigger, look);

// What `AlertDialog` is assignable to, the styled one is too.
export const sameCall: typeof AlertDialog = Discard;

// Two cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const EditorMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: EditorMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
  },
  view: (h, model) =>
    h.div(
      Opener(h, { props: { open: model.confirming, popupId: "discard" } }).children("Discard"),
      Discard(h, {
        key: "discard",
        props: { open: model.confirming, id: "discard" },
        onEmit: {
          RequestedOpen: () => EditorMessage.RequestedOpen(),
          RequestedClose: () => EditorMessage.RequestedClose(),
          Settled: () => undefined,
        },
        view: (alertDialog) =>
          h.div(
            // A part's result still chains.
            alertDialog.trigger(h.button).class("danger").children("Discard draft"),
            // The optional parts stay optional, and the parts this package passes through stay.
            alertDialog
              .portal(h.dialog)
              ?.children(
                alertDialog.backdrop(h.div),
                alertDialog
                  .viewport(h.div)
                  .children(
                    alertDialog
                      .popup(h.div)
                      .children(
                        alertDialog.title(h.h2).children("Discard draft?"),
                        alertDialog.description(h.p).children("You cannot undo this."),
                        alertDialog.initialFocus(alertDialog.close(h.button)).children("Cancel"),
                      ),
                  ),
              ),
          ),
      }),
    ),
});
