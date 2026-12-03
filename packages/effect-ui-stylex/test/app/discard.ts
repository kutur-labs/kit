// A page with an AlertDialog as `AlertDialogContent` draws it: a question, the answer that loses
// nothing focused first, and the one that destroys. The render and browser tests mount it.

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kutur-kit/effect-ui-stylex/alert-dialog";
import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({ Asked: {}, Kept: {}, Discarded: {} });

export const Discard = Html.component({
  name: "Discard",
  props: Schema.Struct({
    /** Whether the question shows as the page starts. */
    open: Schema.Boolean,
  }),
  model: Schema.Struct({ open: Schema.Boolean, discarded: Schema.Int }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, discarded: 0 }),

  update: {
    Asked: ($) => $.evolve({ open: true }),
    Kept: ($) => $.evolve({ open: false }),
    Discarded: ($) => $.evolve({ open: false, discarded: (discarded) => discarded + 1 }),
  },

  view: (h, model) =>
    AlertDialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => Message.Asked(),
        RequestedClose: () => Message.Kept(),
        Settled: () => undefined,
      },
      view: (alertDialog) =>
        h.main.attrs(stylex.attrs(s.page)).children(
          alertDialog.trigger(Button(h, { active: alertDialog.open })).children("Discard draft…"),
          h.output.children(`Discarded ${model.discarded}`),
          AlertDialogContent(h, alertDialog)?.children(
            AlertDialogHeader(h).children(
              AlertDialogTitle(h, alertDialog).children("Discard this draft?"),
              AlertDialogDescription(h, alertDialog).children(
                "“Spring notes” has changes you have not saved.",
              ),
            ),
            AlertDialogFooter(h).children(
              // Focus starts on the answer that loses nothing.
              alertDialog.initialFocus(alertDialog.close(Button(h))).children("Keep editing"),
              Button(h, {
                variant: "solid",
                tone: "danger",
                onPress: Message.Discarded(),
              }).children("Discard"),
            ),
          ),
        ),
    }),
});
