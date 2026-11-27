// A page with the theme's AlertDialog, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { AlertDialog } from "@kutur-kit/effect-ui-stylex-theme/alert-dialog";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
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

const Primary = Button.restyle(Button.primary);

const DraftMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  PressedDiscard: {},
});

export const Draft = Html.component({
  name: "Draft",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: DraftMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
    PressedDiscard: ($) => $.evolve({ confirming: false }),
  },
  view: (h, model) =>
    AlertDialog(h, {
      props: { open: model.confirming },
      onEmit: {
        RequestedOpen: () => DraftMessage.RequestedOpen(),
        RequestedClose: () => DraftMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (alertDialog) =>
        h.main
          .class(sx(styles.page))
          .children(
            alertDialog.trigger(h.button).children("Discard draft"),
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
                        alertDialog.title(h.h2).children("Discard the draft?"),
                        alertDialog.description(h.p).children("You cannot undo this."),
                        h.div
                          .class(sx(styles.actions))
                          .children(
                            alertDialog.close(h.button).children("Keep editing"),
                            Primary(h, { onPress: DraftMessage.PressedDiscard() }).children(
                              "Discard",
                            ),
                          ),
                      ),
                  ),
              ),
          ),
    }),
});
