// What PopoverStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Popover writes on each part and on a PopoverTrigger, which the State types are read from, and
// the inline declarations it writes, which `Owns` keeps out of the parts' styles.
// test/types/parts.ts checks the parts, and test/browser/popover.test.ts what the mount writes.
import { Dialog, Popover, PopoverTrigger } from "@effect/ui-kit";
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
  "positioner",
  "popup",
  "arrow",
  "viewport",
  "title",
  "description",
  "close",
] as const;

const scene = (props: Parameters<typeof Popover.init>[0]) =>
  Scene.start(Popover, props, {
    elements: Html,
    view: (popover, h) =>
      h.div(
        popover.trigger({
          element: h.button.attrs({ id: "bell", "data-testid": "trigger" }),
          disabled: props.modal === true,
        }),
        popover
          .portal(h.dialog.attr("data-testid", "portal"))
          ?.children(
            popover.backdrop(h.div.attr("data-testid", "backdrop")),
            popover
              .positioner(h.div.attr("data-testid", "positioner"))
              .children(
                popover
                  .popup(h.div.attr("data-testid", "popup"))
                  .children(
                    popover.arrow(h.div.attr("data-testid", "arrow")),
                    popover
                      .viewport(h.div.attr("data-testid", "viewport"))
                      .children(
                        popover.title(h.h2.attr("data-testid", "title")),
                        popover.description(h.p.attr("data-testid", "description")),
                        popover.close(h.button.attr("data-testid", "close")),
                      ),
                  ),
              ),
          ),
      ),
  });

const rest = initialModel(Popover, { open: false });

const shown = { ...initialModel(Dialog, { open: false }), mounted: true, started: true };

// Open for the trigger by a press on it.
const pressed = { ...rest, trigger: "bell", reason: "trigger-press" };

// Every state the view draws a part in: its first frame open, open by a press and by hover, for
// another trigger, with a dialog open inside, on each side and alignment, where the browser
// placed it, moving to another trigger, each change that skips its transition, closing, and
// closed but kept mounted. The trigger is disabled in the modal one.
const scenes = () => [
  scene({ open: true }),
  scene({ open: true }).given(pressed).givenChild(Dialog, shown),
  scene({ open: true })
    .given({ ...pressed, reason: "trigger-hover" })
    .givenChild(Dialog, shown),
  scene({ open: true, modal: true })
    .given({ ...rest, trigger: "other" })
    .givenChild(Dialog, shown),
  scene({ open: true }).givenChild(Dialog, { ...shown, nestedOpen: 2 }),
  scene({ open: true, side: "top", align: "start" }),
  scene({ open: true, side: "left", align: "end" }),
  scene({ open: true, side: "right" }),
  scene({ open: true, side: "inline-start" }),
  scene({ open: true, side: "inline-end" }),
  scene({ open: true }).given({
    ...rest,
    placement: { side: "top", align: "end", anchorHidden: true, arrowUncentered: true },
  }),
  scene({ open: true })
    .given({ ...rest, switched: true, transition: { direction: "left up", entered: false } })
    .givenChild(Dialog, shown),
  scene({ open: true, openMethod: "keyboard" }).given(pressed).givenChild(Dialog, shown),
  scene({ open: false })
    .given({ ...rest, closeReason: "escape-key" })
    .givenChild(Dialog, shown),
  scene({ open: false })
    .given({ ...rest, closeReason: "focus-out" })
    .givenChild(Dialog, shown),
  scene({ open: false }).givenChild(Dialog, shown),
  scene({ open: false, keepMounted: true }),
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

it("@effect/ui-kit writes the attributes PopoverStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };

  const placed = {
    "data-side": ["bottom", "inline-end", "inline-start", "left", "right", "top"],
    "data-align": ["center", "end", "start"],
  };

  const instant = { "data-instant": ["click", "dismiss", "focus", "trigger-change"] };
  const found = seen();

  // data-dialog-trigger and data-dialog-backdrop are how the popover's Dialog finds its own
  // elements: each holds the portal's id.
  const own = [scene({ open: true }).get(Locator.testId("portal")).attrs?.["id"]];

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes Popover's view writes changed. Read each State in src/popover-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    trigger: {
      "aria-expanded": ["false", "true"],
      "data-popup-open": [""],
      "data-pressed": [""],
      "data-disabled": [""],
      "data-dialog-trigger": own,
    },
    portal: {},
    backdrop: { ...open, ...transition, "data-dialog-backdrop": own },
    positioner: { ...open, ...placed, ...instant, "data-anchor-hidden": [""] },
    popup: { ...open, ...transition, ...placed, ...instant, "data-nested-dialog-open": [""] },
    arrow: { ...open, ...placed, "data-uncentered": [""] },
    // The direction is whatever the Model holds: the browser measures it.
    viewport: {
      ...instant,
      "data-transitioning": [""],
      "data-activation-direction": ["left up"],
    },
    title: {},
    description: {},
    close: {},
  });
});

it("@effect/ui-kit writes inline what Popover's parts own, and the custom properties they document", () => {
  const found = seen();

  // The portal takes no styles: its whole box is reset inline.
  const styled = parts.filter((part) => part !== "portal");

  expect(Object.fromEntries(styled.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Popover">()({
      trigger: [],
      backdrop: ["userSelect", "WebkitUserSelect", "pointerEvents"],
      positioner: ["position", "inset", "margin"],
      popup: [],
      arrow: ["position", "left", "top"],
      viewport: [],
      title: [],
      description: [],
      close: [],
    }),
  );

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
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

  // What PopoverStyle leaves the portal without styles for.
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

// The union above has `pointerEvents` from the Dialog's closed backdrop too, so it cannot tell
// whether the popover still writes its own. `PopoverBackdrop` in owned.ts is a family apart from
// `DialogBackdrop` for this state alone.
it.each([
  { reason: "trigger-press", inline: ["WebkitUserSelect", "userSelect"] },
  { reason: "trigger-hover", inline: ["WebkitUserSelect", "pointerEvents", "userSelect"] },
])(
  "@effect/ui-kit lets presses through a shown popover's backdrop by hover and not by a press: $reason",
  ({ reason, inline }) => {
    const found = observed();

    found.add(
      scene({ open: true })
        .given({ ...pressed, reason })
        .givenChild(Dialog, shown)
        .get(Locator.testId("backdrop")),
    );

    expect(found.inline()).toEqual(inline);
  },
);

// PopoverTrigger is a view function, so a component of the test's own draws it.
const Toolbar = Html.component({
  name: "Toolbar",
  props: Schema.Struct({
    open: Schema.Boolean,
    pressed: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    PopoverTrigger(h, { props: { ...h.props, popupId: "inbox" } }).attr("data-testid", "trigger"),
});

it("@effect/ui-kit writes on a PopoverTrigger what it writes on the trigger part, and nothing inline", () => {
  const found = observed(["aria-expanded"]);

  for (const props of [
    { open: false },
    { open: true },
    { open: true, pressed: true },
    { open: false, pressed: true },
    { open: false, disabled: true },
  ]) {
    found.add(Scene.start(Toolbar, props).get(Locator.testId("trigger")));
  }

  expect(
    found.data(),
    "The attributes PopoverTrigger writes changed. PopoverStyle.styledTrigger reads the trigger part's State from them.",
  ).toEqual({
    "aria-expanded": ["false", "true"],
    "data-popup-open": [""],
    "data-pressed": [""],
    "data-disabled": [""],
    // The popover's id, which the Dialog finds its triggers by.
    "data-dialog-trigger": ["inbox"],
  });

  expect({ trigger: found.inline() }).toEqual(writes<"Popover">()({ trigger: [] }));
});
