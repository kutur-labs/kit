// What DialogStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Dialog writes on each part and on a DialogTrigger, which the State types are read from, and the
// inline declarations it writes, which `Owns` keeps out of the parts' styles. test/types/parts.ts
// checks the parts.
import { Dialog, DialogTrigger } from "@effect/ui-kit";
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

const scene = (props: Parameters<typeof Dialog.init>[0]) =>
  Scene.start(Dialog, props, {
    elements: Html,
    view: (dialog, h) =>
      h.div(
        dialog.trigger(h.button.attr("data-testid", "trigger")),
        dialog
          .portal(h.dialog.attr("data-testid", "portal"))
          ?.children(
            dialog.backdrop(h.div.attr("data-testid", "backdrop")),
            dialog
              .viewport(h.div.attr("data-testid", "viewport"))
              .children(
                dialog
                  .popup(h.div.attr("data-testid", "popup"))
                  .children(
                    dialog.title(h.h2.attr("data-testid", "title")),
                    dialog.description(h.p.attr("data-testid", "description")),
                    dialog.close(h.button.attr("data-testid", "close")),
                  ),
              ),
          ),
      ),
  });

const shown = { ...initialModel(Dialog, { open: false }), mounted: true, started: true };

// Every state the view draws a part in: its first frame open, open, with a dialog open inside,
// closing, closed but kept mounted, and nested with its backdrop forced.
const scenes = () => [
  scene({ open: true }),
  scene({ open: true }).given(shown),
  scene({ open: true }).given({ ...shown, nestedOpen: 2 }),
  scene({ open: false }).given(shown),
  scene({ open: false, keepMounted: true }),
  scene({ open: true, forceRenderBackdrop: true }).given(shown).shared(Dialog, { open: true }),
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

it("@effect/ui-kit writes the attributes DialogStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };
  const nesting = { "data-nested": [""], "data-nested-dialog-open": [""] };
  const found = seen();

  // data-dialog-trigger and data-dialog-backdrop are how the dialog finds its own elements: each
  // holds the portal's id.
  const own = [scene({ open: true }).get(Locator.testId("portal")).attrs?.["id"]];

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes Dialog's view writes changed. Read each State in src/dialog-style.ts from the new ones, and document a new one as a State field.",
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

it("@effect/ui-kit writes inline what Dialog's parts own, and the custom properties they document", () => {
  const found = seen();

  // The portal takes no styles: its whole box is reset inline.
  const styled = parts.filter((part) => part !== "portal");

  expect(Object.fromEntries(styled.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Dialog">()({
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

  // What DialogStyle leaves the portal without styles for.
  for (const props of [
    { open: true },
    { open: true, topLayer: false },
    { open: false, keepMounted: true },
  ] as const) {
    const found = observed();

    found.add(scene(props).get(Locator.testId("portal")));

    expect(found.inline()).toEqual(reset);
  }
});

// DialogTrigger is a view function, so a component of the test's own draws it.
const Toolbar = Html.component({
  name: "Toolbar",
  props: Schema.Struct({ open: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    DialogTrigger(h, { props: { ...h.props, popupId: "confirm" } }).attr("data-testid", "trigger"),
});

it("@effect/ui-kit writes on a DialogTrigger what it writes on the trigger part, and nothing inline", () => {
  const found = observed(["aria-expanded"]);

  for (const open of [false, true]) {
    found.add(Scene.start(Toolbar, { open }).get(Locator.testId("trigger")));
  }

  expect(
    found.data(),
    "The attributes DialogTrigger writes changed. DialogStyle.styledTrigger reads the trigger part's State from them.",
  ).toEqual({
    "aria-expanded": ["false", "true"],
    "data-popup-open": [""],
    // The dialog's id, which it finds its triggers by.
    "data-dialog-trigger": ["confirm"],
  });

  expect({ trigger: found.inline() }).toEqual(writes<"Dialog">()({ trigger: [] }));
});
