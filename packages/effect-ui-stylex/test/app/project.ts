// A page with a Dialog as `DialogContent` draws it, which the render and browser tests mount.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type DialogWidth,
} from "@kutur-kit/effect-ui-stylex/dialog";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  // Room around the control: effect/ui/kit keeps a popup off the viewport's edges, and lays a
  // list over its trigger only where the trigger is clear of them.
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  },
});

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
        h.main.attrs(stylex.attrs(s.page)).children(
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
