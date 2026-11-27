import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { AlertDialog } from "@kutur-kit/effect-ui-stylex-theme/alert-dialog";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, sections } from "../demo.ts";
import { Danger } from "./button.ts";

const styles = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.md },
  status: { color: color.muted, fontSize: fontSize.md },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: space.sm,
    marginBlockStart: space.md,
  },
});

const AlertDialogDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  PressedDiscard: {},
});

const AlertDialogDemo = Html.component({
  name: "AlertDialogDemo",
  model: Schema.Struct({ confirming: Schema.Boolean, discarded: Schema.Int }),
  message: AlertDialogDemoMessage,
}).make({
  init: () => ({ confirming: false, discarded: 0 }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
    PressedDiscard: ($) => $.evolve({ confirming: false, discarded: (discarded) => discarded + 1 }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        AlertDialog(h, {
          props: { open: model.confirming },
          onEmit: {
            RequestedOpen: () => AlertDialogDemoMessage.RequestedOpen(),
            RequestedClose: () => AlertDialogDemoMessage.RequestedClose(),
            Settled: () => undefined,
          },
          view: (alertDialog) =>
            h.div.class(sx(styles.row)).children(
              alertDialog.trigger(h.button).children("Discard draft"),
              h.output
                .class(sx(styles.status))
                .attr("hidden", model.discarded === 0 ? "" : undefined)
                .children(`Discarded ${model.discarded}`),
              alertDialog.portal(h.dialog)?.children(
                alertDialog.backdrop(h.div),
                alertDialog.viewport(h.div).children(
                  alertDialog.popup(h.div).children(
                    alertDialog.title(h.h2).children("Discard this draft?"),
                    alertDialog
                      .description(h.p)
                      .children("“Spring notes” has changes you have not saved."),
                    h.div.class(sx(styles.actions)).children(
                      // Focus starts on the answer that loses nothing.
                      alertDialog
                        .initialFocus(alertDialog.close(h.button))
                        .children("Keep editing"),
                      Danger(h, { onPress: AlertDialogDemoMessage.PressedDiscard() }).children(
                        "Discard",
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
  summary: "A modal question that stays until it is answered: a press outside leaves it open.",
  page: (h) => AlertDialogDemo(h, {}),
};
