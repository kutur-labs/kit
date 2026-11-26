import { UiSchema } from "@effect/ui";
import { Dialog } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { DialogStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

export const styles = stylex.create({
  page: { padding: 16 },
  button: {
    minBlockSize: 44,
    paddingInline: 16,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "currentColor",
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
  },
  pressed: { backgroundColor: "Highlight", color: "HighlightText" },
  backdrop: {
    backgroundColor: "rgb(0 0 0 / 0.5)",
    transitionProperty: "opacity",
    transitionDuration: "150ms",
  },
  viewport: { display: "grid", placeItems: "center", padding: 16 },
  popup: {
    boxSizing: "border-box",
    inlineSize: "100%",
    maxInlineSize: 288,
    padding: 24,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "CanvasText",
    backgroundColor: "Canvas",
    color: "CanvasText",
    transitionProperty: "opacity, scale",
    transitionDuration: "150ms",
  },
  entering: { opacity: 0, scale: "0.95" },
  leaving: { opacity: 0 },
  title: { margin: 0, fontSize: 20 },
});

const Confirm = DialogStyle.styled(Dialog, {
  trigger: (state) => [styles.button, state.popupOpen && styles.pressed],
  backdrop: (state) => [styles.backdrop, state.transitionStatus !== null && styles.leaving],
  viewport: styles.viewport,
  popup: (state) => [
    styles.popup,
    state.transitionStatus === "starting" && styles.entering,
    state.transitionStatus === "ending" && styles.leaving,
  ],
  title: styles.title,
  close: styles.button,
});

const ProjectMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Project = Html.component({
  name: "Project",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: ProjectMessage,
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
        RequestedOpen: () => ProjectMessage.RequestedOpen(),
        RequestedClose: () => ProjectMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.main
          .class(sx(styles.page))
          .children(
            dialog.trigger(h.button).children("Delete project"),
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
                        dialog.close(h.button).children("Cancel"),
                      ),
                  ),
              ),
          ),
    }),
});
