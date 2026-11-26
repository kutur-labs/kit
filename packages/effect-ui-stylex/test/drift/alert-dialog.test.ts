// What AlertDialogStyle relies on that no type shows: @effect/ui-kit's AlertDialog draws a Dialog,
// so its view writes on each part the data attributes DialogStyle's State types are read from and
// the inline declarations `Owns` keeps out of the parts' styles. test/types/parts.ts checks the
// parts.
import { AlertDialog, Dialog } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
  "trigger",
  "portal",
  "backdrop",
  "viewport",
  "popup",
  "title",
  "description",
  "close",
] as const;

// AlertDialog is a view function, so a component of the test's own draws it.
const Editor = Html.component({
  name: "Editor",
  props: Schema.Struct({
    open: Schema.Boolean,
    keepMounted: Schema.optional(Schema.Boolean),
    forceRenderBackdrop: Schema.optional(Schema.Boolean),
    topLayer: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    AlertDialog(h, {
      props: h.props,
      onEmit: {
        RequestedOpen: () => undefined,
        RequestedClose: () => undefined,
        Settled: () => undefined,
      },
      view: (alertDialog) =>
        h.div(
          alertDialog.trigger(h.button.attr("data-testid", "trigger")),
          alertDialog
            .portal(h.dialog.attr("data-testid", "portal"))
            ?.children(
              alertDialog.backdrop(h.div.attr("data-testid", "backdrop")),
              alertDialog
                .viewport(h.div.attr("data-testid", "viewport"))
                .children(
                  alertDialog
                    .popup(h.div.attr("data-testid", "popup"))
                    .children(
                      alertDialog.title(h.h2.attr("data-testid", "title")),
                      alertDialog.description(h.p.attr("data-testid", "description")),
                      alertDialog.close(h.button.attr("data-testid", "close")),
                    ),
                ),
            ),
        ),
    }),
});

const shown = { ...initialModel(Dialog, { open: false }), mounted: true, started: true };

// Every state the view draws a part in: its first frame open, open, with a dialog open inside,
// closing, closed but kept mounted, and nested with its backdrop forced.
const scenes = () => [
  Scene.start(Editor, { open: true }),
  Scene.start(Editor, { open: true }).givenChild(Dialog, shown),
  Scene.start(Editor, { open: true }).givenChild(Dialog, { ...shown, nestedOpen: 2 }),
  Scene.start(Editor, { open: false }).givenChild(Dialog, shown),
  Scene.start(Editor, { open: false, keepMounted: true }),
  Scene.start(Editor, { open: true, forceRenderBackdrop: true })
    .givenChild(Dialog, shown)
    .shared(Dialog, { open: true }),
];

const seen = () => {
  // The trigger's `popupOpen` is read from `aria-expanded`.
  const found = Object.fromEntries(
    parts.map((part) => [part, observed(part === "trigger" ? ["aria-expanded"] : [])]),
  );

  for (const drawn of scenes()) {
    for (const part of parts) {
      const element = drawn.query(Locator.testId(part));

      if (element !== undefined) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes on an AlertDialog's parts the attributes DialogStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };
  const nesting = { "data-nested": [""], "data-nested-dialog-open": [""] };
  const found = seen();

  // data-dialog-trigger and data-dialog-backdrop are how the dialog finds its own elements: each
  // holds the portal's id.
  const own = [Scene.start(Editor, { open: true }).get(Locator.testId("portal")).attrs?.["id"]];

  expect(own).toEqual([expect.stringMatching(/\S/)]);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes AlertDialog's view writes changed. AlertDialogStyle reads DialogStyle's states from them: give it states of its own in src/alert-dialog-style.ts if the two now differ.",
  ).toEqual({
    trigger: {
      "aria-expanded": ["false", "true"],
      "data-popup-open": [""],
      "data-dialog-trigger": own,
    },
    portal: {},
    backdrop: { ...open, ...transition, "data-dialog-backdrop": own },
    viewport: { ...open, ...transition, ...nesting },
    popup: { ...open, ...transition, ...nesting },
    title: {},
    description: {},
    close: {},
  });
});

it("@effect/ui-kit writes inline what AlertDialog's parts own, and the custom properties they document", () => {
  const found = seen();

  // The portal takes no styles: its whole box is reset inline.
  const styled = parts.filter((part) => part !== "portal");

  expect(Object.fromEntries(styled.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"AlertDialog">()({
      trigger: [],
      backdrop: ["userSelect", "WebkitUserSelect", "pointerEvents"],
      viewport: ["pointerEvents"],
      popup: [],
      title: [],
      description: [],
      close: [],
    }),
  );

  expect(found["popup"]?.custom()).toEqual(["--nested-dialogs"]);
});

it("@effect/ui-kit resets the portal's whole box inline, in the top layer and in place", () => {
  const reset = [
    "background",
    "border",
    "color",
    "height",
    "inset",
    "margin",
    "maxHeight",
    "maxWidth",
    "overflow",
    "padding",
    "position",
    "width",
  ];

  // What AlertDialogStyle leaves the portal without styles for.
  for (const props of [
    { open: true },
    { open: true, topLayer: false },
    { open: false, keepMounted: true },
  ] as const) {
    const found = observed();

    found.add(Scene.start(Editor, props).get(Locator.testId("portal")));

    expect(found.inline()).toEqual(reset);
  }
});
