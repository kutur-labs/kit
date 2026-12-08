// A page with a Dialog as `DialogContent` draws it, which the render and browser tests mount.

import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type DialogWidth,
} from "@kutur-kit/effect-ui/dialog";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./project.css.ts";

const Message = UiSchema.TaggedEnum({ Asked: {}, Dismissed: {}, Confirmed: {} });

const widths = ["sm", "md", "lg"] as const satisfies ReadonlyArray<DialogWidth>;

export const Project = Html.component({
  name: "Project",
  props: Schema.Struct({
    /** Whether the dialog is open as the page starts. */
    open: Schema.Boolean,
    width: Schema.optional(Schema.Literals(widths)),
    /** The name of the corner button, or `null` for none. */
    closeLabel: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  model: Schema.Struct({ open: Schema.Boolean, deleted: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, deleted: false }),

  update: {
    Asked: ($) => $.evolve({ open: true }),
    Dismissed: ($) => $.evolve({ open: false }),
    Confirmed: ($) => $.evolve({ open: false, deleted: true }),
  },

  view: (h, model) =>
    Dialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => Message.Asked(),
        RequestedClose: () => Message.Dismissed(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        Style.on(h, "main", s.page).children(
          // The trigger is behaviour only: it takes any drawn button, which keeps its hover look
          // while the dialog is open.
          dialog
            .trigger(Button(h, { variant: "outline", tone: "danger", active: dialog.open }))
            .children("Delete project…"),
          h.output.children(model.deleted ? "Deleted." : "Nothing deleted."),
          DialogContent(h, dialog, {
            width: h.props.width,
            closeLabel: h.props.closeLabel,
          })?.children(
            DialogHeader(h).children(
              DialogTitle(h, dialog).children("Delete the project?"),
              DialogDescription(h, dialog).children("Its deployments and domains go with it."),
            ),
            DialogFooter(h).children(
              dialog.close(Button(h)).children("Cancel"),
              Button(h, {
                variant: "solid",
                tone: "danger",
                onPress: Message.Confirmed(),
              }).children("Delete"),
            ),
          ),
        ),
    }),
});
