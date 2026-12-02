// An app's own elements over @effect/ui-kit's Dialog, with no component library: each is drawn
// with Effect UI's builder and one `stylex.attrs` call, and its state is a value the view gets.
import type * as Component from "@effect/ui/Component";
import type { Styled } from "@kutur-kit/effect-ui-stylex/style";

import { UiSchema } from "@effect/ui";
import { Dialog } from "@effect/ui-kit/Dialog";
import { Html } from "@effect/ui/html";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

type DialogParts = Component.Headless.Parts<typeof Dialog>;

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
  // @effect/ui-kit resets the portal to a box with no height along the viewport's top, so the layers
  // inside it position themselves.
  backdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgb(0 0 0 / 0.5)",
    transitionProperty: "opacity",
    transitionDuration: "150ms",
  },
  viewport: { position: "fixed", inset: 0, display: "grid", placeItems: "center", padding: 16 },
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
  // The first frame and the exit, and the first frame alone.
  away: { opacity: 0 },
  small: { scale: "0.95" },
  title: { margin: 0, fontSize: 20 },
  roomy: { paddingBlock: 32 },
});

/**
 * The panel. `style` is the caller's, applied after the look in the same call, so it wins
 * property by property; its type rejects what StyleX would not apply.
 */
const Popup = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "popup" | "transitionStatus">,
  options: Styled = {},
) =>
  dialog.popup(
    h.div.attrs(
      stylex.attrs(
        styles.popup,
        dialog.transitionStatus !== null && styles.away,
        dialog.transitionStatus === "starting" && styles.small,
        options.style,
      ),
    ),
  );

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
    Dialog(h, {
      props: { open: model.confirming },
      onEmit: {
        RequestedOpen: () => ProjectMessage.RequestedOpen(),
        RequestedClose: () => ProjectMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.main
          .attrs(stylex.attrs(styles.page))
          .children(
            dialog
              .trigger(h.button.attrs(stylex.attrs(styles.button, dialog.open && styles.pressed)))
              .children("Delete project"),
            dialog
              .portal(h.div)
              ?.children(
                dialog.backdrop(
                  h.div.attrs(
                    stylex.attrs(styles.backdrop, dialog.transitionStatus !== null && styles.away),
                  ),
                ),
                dialog
                  .viewport(h.div.attrs(stylex.attrs(styles.viewport)))
                  .children(
                    Popup(h, dialog, { style: styles.roomy }).children(
                      dialog
                        .title(h.h2.attrs(stylex.attrs(styles.title)))
                        .children("Delete the project?"),
                      dialog.description(h.p).children("This cannot be undone."),
                      dialog.close(h.button.attrs(stylex.attrs(styles.button))).children("Cancel"),
                    ),
                  ),
              ),
          ),
    }),
});
