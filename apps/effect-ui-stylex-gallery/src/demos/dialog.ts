import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Dialog } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, sections } from "../demo.ts";
import { Danger } from "./button.ts";

const styles = stylex.create({
  actions: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: space.sm,
    marginBlockStart: space.md,
  },
});

const DialogDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  PressedDelete: {},
});

const DialogDemo = Html.component({
  name: "DialogDemo",
  model: Schema.Struct({ confirming: Schema.Boolean, deleted: Schema.Int }),
  message: DialogDemoMessage,
}).make({
  init: () => ({ confirming: false, deleted: 0 }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
    PressedDelete: ($) => $.evolve({ confirming: false, deleted: (deleted) => deleted + 1 }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        Dialog(h, {
          props: { open: model.confirming },
          onEmit: {
            RequestedOpen: () => DialogDemoMessage.RequestedOpen(),
            RequestedClose: () => DialogDemoMessage.RequestedClose(),
            Settled: () => undefined,
          },
          view: (dialog) =>
            h.div.children(
              dialog.trigger(h.button).children("Delete draft"),
              h.output
                .attr("hidden", model.deleted === 0 ? "" : undefined)
                .children(`Deleted ${model.deleted}`),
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
                          dialog.title(h.h2).children("Delete this draft?"),
                          dialog
                            .description(h.p)
                            .children("“Spring notes” and its 12 comments are deleted for good."),
                          dialog.close(Dialog.closeButton(h)).attr("aria-label", "Close"),
                          h.div
                            .class(sx(styles.actions))
                            .children(
                              dialog.close(h.button).children("Keep it"),
                              Danger(h, { onPress: DialogDemoMessage.PressedDelete() }).children(
                                "Delete",
                              ),
                            ),
                        ),
                    ),
                ),
            ),
        }),
      ),
    ),
});

export const demo: Demo = {
  group: "Overlays",
  summary: "A modal panel that keeps the rest of the page inert until it closes.",
  page: (h) => DialogDemo(h, {}),
};
