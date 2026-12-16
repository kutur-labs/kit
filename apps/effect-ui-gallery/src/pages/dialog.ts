// The Dialog page: the whole dialog as `DialogContent` draws it, its widths, a
// popup that scrolls, and another anatomy composed from the same drawn elements.

import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  DialogViewport,
  type DialogWidth,
} from "@kutur-kit/effect-ui/dialog";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack } from "../kit.ts";
import { dialogs } from "./pages.css.ts";

const Name = Schema.Literals(["demo", "sm", "md", "lg", "long", "sheet"]);

type Name = typeof Name.Type;

const widths = [
  { name: "sm", label: "Small" },
  { name: "md", label: "Medium" },
  { name: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ name: DialogWidth; label: string }>>;

const terms = [
  "You may use the service for any project you own or are a member of.",
  "A deployment stays online until you delete it or its project.",
  "Logs are kept for thirty days, and build caches for seven.",
  "A custom domain needs a DNS record that points at the project.",
  "Environment variables are encrypted at rest and shown once.",
  "Usage above the plan's allowance is billed at the end of the month.",
  "A project can be transferred to another team by one of its owners.",
  "Deleting a project deletes its deployments, domains and variables.",
  "Members of a team see every project of that team.",
  "We may change these terms, and will tell you thirty days before.",
];

const DialogPageMessage = UiSchema.TaggedEnum({
  Opened: { name: Name },
  Closed: {},
  Confirmed: {},
});

type Message = typeof DialogPageMessage.Type;

// One dialog of the page is open at a time, so the page holds which.
const events = (name: Name) => ({
  RequestedOpen: (): Message => DialogPageMessage.Opened({ name }),
  RequestedClose: (): Message => DialogPageMessage.Closed(),
  Settled: () => undefined,
});

/** Dialog's page. */
export const DialogPage = Html.component({
  name: "DialogPage",
  model: Schema.Struct({ open: Schema.NullOr(Name), confirmed: Schema.Int }),
  message: DialogPageMessage,
}).make({
  init: () => ({ open: null, confirmed: 0 }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    Closed: ($) => $.evolve({ open: null }),
    Confirmed: ($) => $.evolve({ open: null, confirmed: (confirmed) => confirmed + 1 }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/dialog",
        title: "Dialog",
        lead: "The elements of effect/ui/kit's Dialog, drawn. DialogContent is the whole dialog: the portal, the backdrop, the popup and a close button in its corner.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A confirmation",
          caption:
            "The trigger is behaviour only, so it takes any drawn Button. This one keeps its hover look while the dialog is open.",
          code: "dialog.trigger(Button(h, { active: dialog.open }))",
        },
        Dialog(h, {
          key: "demo",
          props: { open: model.open === "demo" },
          onEmit: events("demo"),
          view: (dialog) =>
            row(h).children(
              dialog
                .trigger(Button(h, { variant: "outline", tone: "danger", active: dialog.open }))
                .children("Delete project…"),
              Style.on(h, "output", dialogs.body).children(
                model.confirmed === 0 ? "Nothing deleted." : "Project deleted.",
              ),
              DialogContent(h, dialog, { width: "sm" })?.children(
                DialogHeader(h).children(
                  DialogTitle(h, dialog).children("Delete the project?"),
                  DialogDescription(h, dialog).children(
                    "Its deployments, domains and environment variables go with it. This cannot be undone.",
                  ),
                ),
                DialogFooter(h).children(
                  dialog.close(Button(h)).children("Cancel"),
                  Button(h, {
                    variant: "solid",
                    tone: "danger",
                    onPress: DialogPageMessage.Confirmed(),
                  }).children("Delete project"),
                ),
              ),
            ),
        }),
      ),

      section(
        h,
        {
          id: "widths",
          heading: "Widths",
          caption: "24, 32 or 44rem at most, and never wider than the screen leaves.",
          code: 'DialogContent(h, dialog, { width: "lg" })',
        },
        row(h).children(
          widths.map(({ name, label }) =>
            Dialog(h, {
              key: name,
              props: { open: model.open === name },
              onEmit: events(name),
              view: (dialog) =>
                h.div.children(
                  dialog.trigger(Button(h, { active: dialog.open })).children(label),
                  DialogContent(h, dialog, { width: name })?.children(
                    DialogHeader(h).children(
                      DialogTitle(h, dialog).children(`A ${label.toLowerCase()} dialog`),
                      DialogDescription(h, dialog).children(
                        "The popup is as wide as its content needs, up to its width, with the page's gutter around it on a small screen.",
                      ),
                    ),
                    DialogFooter(h).children(
                      dialog.close(Button(h, { variant: "solid" })).children("Done"),
                    ),
                  ),
                ),
            }),
          ),
        ),
      ),

      section(
        h,
        {
          id: "long",
          heading: "More than fits",
          caption:
            "A popup taller than the screen scrolls inside itself, and scrolling to its end leaves the page still.",
          code: "DialogContent(h, dialog)?.children(…)",
        },
        Dialog(h, {
          key: "long",
          props: { open: model.open === "long" },
          onEmit: events("long"),
          view: (dialog) =>
            h.div.children(
              dialog.trigger(Button(h, { active: dialog.open })).children("Read the terms"),
              DialogContent(h, dialog)?.children(
                DialogHeader(h).children(
                  DialogTitle(h, dialog).children("Terms of service"),
                  DialogDescription(h, dialog).children("Last changed on 3 November 2026."),
                ),
                Style.on(h, "ol", dialogs.list).children(
                  [...terms, ...terms].map((term, index) => h.li.key(String(index)).children(term)),
                ),
                DialogFooter(h).children(
                  dialog.close(Button(h)).children("Decline"),
                  dialog.close(Button(h, { variant: "solid" })).children("Accept"),
                ),
              ),
            ),
        }),
      ),

      section(
        h,
        {
          id: "anatomy",
          heading: "Another anatomy",
          caption:
            "The package has no Sheet. An app composes one from the drawn backdrop, viewport and popup, with an override of its own on each.",
          code: "DialogPopup(h, dialog, { style: dialog.transitionStatus === null ? styles.sheet : styles.sheetAway })",
        },
        Dialog(h, {
          key: "sheet",
          props: { open: model.open === "sheet" },
          onEmit: events("sheet"),
          view: (dialog) =>
            h.div.children(
              dialog.trigger(Button(h, { active: dialog.open })).children("Open the sheet"),
              dialog.portal(h.div)?.children(
                DialogBackdrop(h, dialog, { style: dialogs.blur }),
                DialogViewport(h, dialog, { style: dialogs.bottom }).children(
                  DialogPopup(h, dialog, {
                    style: dialog.transitionStatus === null ? dialogs.sheet : dialogs.sheetAway,
                  }).children(
                    DialogHeader(h).children(
                      DialogTitle(h, dialog).children("Share the project"),
                      DialogDescription(h, dialog).children(
                        "Anyone with the link can see its deployments.",
                      ),
                    ),
                    DialogFooter(h).children(
                      dialog.close(Button(h)).children("Close"),
                      dialog.close(Button(h, { variant: "solid" })).children("Copy the link"),
                    ),
                  ),
                ),
              ),
            ),
        }),
      ),
    ),
});
