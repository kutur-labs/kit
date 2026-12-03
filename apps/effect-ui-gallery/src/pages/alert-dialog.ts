// The AlertDialog page: a question that stays until it is answered, with the answer that loses
// nothing focused first, and one that destroys.

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kutur-kit/effect-ui-stylex/alert-dialog";
import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { text } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack, Trash } from "../kit.ts";

const Name = Schema.Literals(["discard", "delete"]);

type Name = typeof Name.Type;

const AlertDialogPageMessage = UiSchema.TaggedEnum({
  Opened: { name: Name },
  Closed: {},
  Answered: { name: Name },
});

type Message = typeof AlertDialogPageMessage.Type;

const events = (name: Name) => ({
  RequestedOpen: (): Message => AlertDialogPageMessage.Opened({ name }),
  RequestedClose: (): Message => AlertDialogPageMessage.Closed(),
  Settled: () => undefined,
});

/** AlertDialog's page. */
export const AlertDialogPage = Html.component({
  name: "AlertDialogPage",
  model: Schema.Struct({
    open: Schema.NullOr(Name),
    discarded: Schema.Int,
    deleted: Schema.Boolean,
  }),
  message: AlertDialogPageMessage,
}).make({
  init: () => ({ open: null, discarded: 0, deleted: false }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    Closed: ($) => $.evolve({ open: null }),
    Answered: ($, { name }) =>
      name === "discard"
        ? $.evolve({ open: null, discarded: (discarded) => discarded + 1 })
        : $.evolve({ open: null, deleted: true }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/alert-dialog",
        title: "AlertDialog",
        lead: "A question that interrupts, and stays until it is answered: a press outside leaves it open. It is a Dialog with a role and two props fixed, drawn with the Dialog's looks.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Before work is lost",
          caption:
            "Focus starts on the answer that loses nothing, so a stray Enter keeps the draft. Escape answers the same.",
          code: 'alertDialog.initialFocus(alertDialog.close(Button(h))).children("Keep editing")',
        },
        AlertDialog(h, {
          key: "discard",
          props: { open: model.open === "discard" },
          onEmit: events("discard"),
          view: (alertDialog) =>
            row(h).children(
              alertDialog
                .trigger(Button(h, { active: alertDialog.open }))
                .children("Discard draft…"),
              h.output
                .attrs(stylex.attrs(text.muted))
                .children(
                  model.discarded === 0
                    ? "The draft is safe."
                    : `Discarded ${model.discarded} ${model.discarded === 1 ? "draft" : "drafts"}.`,
                ),
              AlertDialogContent(h, alertDialog)?.children(
                AlertDialogHeader(h).children(
                  AlertDialogTitle(h, alertDialog).children("Discard this draft?"),
                  AlertDialogDescription(h, alertDialog).children(
                    "“Spring notes” has changes you have not saved. They will be lost.",
                  ),
                ),
                AlertDialogFooter(h).children(
                  alertDialog.initialFocus(alertDialog.close(Button(h))).children("Keep editing"),
                  Button(h, {
                    variant: "solid",
                    onPress: AlertDialogPageMessage.Answered({ name: "discard" }),
                  }).children("Discard"),
                ),
              ),
            ),
        }),
      ),

      section(
        h,
        {
          id: "danger",
          heading: "An answer that destroys",
          caption:
            "The destructive answer takes the danger tone, solid, last in the footer. On a narrow screen the answers stack, the main one on top.",
          code: 'Button(h, { variant: "solid", tone: "danger", onPress })',
        },
        AlertDialog(h, {
          key: "delete",
          props: { open: model.open === "delete" },
          onEmit: events("delete"),
          view: (alertDialog) =>
            row(h).children(
              alertDialog
                .trigger(Button(h, { tone: "danger", icon: "start", active: alertDialog.open }))
                .children(Trash(h), "Delete account…"),
              h.output
                .attrs(stylex.attrs(text.muted))
                .children(model.deleted ? "Account deleted." : "Account active."),
              AlertDialogContent(h, alertDialog)?.children(
                AlertDialogHeader(h).children(
                  AlertDialogTitle(h, alertDialog).children("Delete your account?"),
                  AlertDialogDescription(h, alertDialog).children(
                    "Your projects, deployments and domains are deleted with it. This cannot be undone.",
                  ),
                ),
                AlertDialogFooter(h).children(
                  alertDialog.initialFocus(alertDialog.close(Button(h))).children("Cancel"),
                  Button(h, {
                    variant: "solid",
                    tone: "danger",
                    onPress: AlertDialogPageMessage.Answered({ name: "delete" }),
                  }).children("Delete account"),
                ),
              ),
            ),
        }),
      ),
    ),
});
