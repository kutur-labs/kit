import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Dialog } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: { padding: space.lg },
  actions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: space.sm,
    marginBlockStart: space.md,
  },
});

// The theme's Button with a layer over it, made once.
const Primary = Button.restyle(Button.primary);

const ProjectMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  PressedDelete: {},
});

export const Project = Html.component({
  name: "Project",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: ProjectMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
    PressedDelete: ($) => $.evolve({ confirming: false }),
  },
  view: (h, model) =>
    Dialog(h, {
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
                        dialog.close(Dialog.closeButton(h)).attr("aria-label", "Close"),
                        h.div
                          .class(sx(styles.actions))
                          .children(
                            dialog.close(h.button).children("Cancel"),
                            Primary(h, { onPress: ProjectMessage.PressedDelete() }).children(
                              "Delete",
                            ),
                          ),
                      ),
                  ),
              ),
          ),
    }),
});
