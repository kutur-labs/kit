// What PreviewCardStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's PreviewCard writes on each part and on a PreviewCardTrigger, which the State
// types are read from, and the inline declarations it writes, which `Owns` keeps out of the parts'
// styles. test/types/parts.ts checks the parts, and test/browser/popover.test.ts what the mount of
// every anchored popup writes.
import { PreviewCard, PreviewCardTrigger } from "@effect/ui-kit";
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
] as const;

const scene = (props: Parameters<typeof PreviewCard.init>[0]) =>
  Scene.start(PreviewCard, props, {
    elements: Html,
    view: (previewCard, h) =>
      h.div(
        previewCard.trigger({ element: h.a.attrs({ id: "type", "data-testid": "trigger" }) }),
        previewCard
          .portal(h.div.attr("data-testid", "portal"))
          ?.children(
            previewCard.backdrop(h.div.attr("data-testid", "backdrop")),
            previewCard
              .positioner(h.div.attr("data-testid", "positioner"))
              .children(
                previewCard
                  .popup(h.div.attr("data-testid", "popup"))
                  .children(
                    previewCard.arrow(h.div.attr("data-testid", "arrow")),
                    previewCard.viewport(h.div.attr("data-testid", "viewport")),
                  ),
              ),
          ),
      ),
  });

const rest = initialModel(PreviewCard, { open: false });

// The card showed its first frame.
const shown = { ...rest, mounted: true, started: true };

// Every state the view draws a part in: its first frame open, open for the trigger and for
// another, on each side and alignment, where the browser placed it, moving to another trigger,
// each change that skips its transition, closing, closed but kept mounted, and drawn in place.
const scenes = () => [
  scene({ open: true }),
  scene({ open: true }).given({ ...shown, trigger: "type" }),
  scene({ open: true, triggerId: "other" }).given(shown),
  scene({ open: true, side: "top", align: "start" }),
  scene({ open: true, side: "left", align: "end" }),
  scene({ open: true, side: "right" }),
  scene({ open: true, side: "inline-start" }),
  scene({ open: true, side: "inline-end" }),
  scene({ open: true }).given({
    ...shown,
    placement: { side: "top", align: "end", anchorHidden: true, arrowUncentered: true },
  }),
  scene({ open: true }).given({ ...shown, transition: { direction: "left up", entered: false } }),
  scene({ open: true }).given({ ...shown, reason: "trigger-focus" }),
  scene({ open: false }).given({ ...shown, closeReason: "escape-key" }),
  scene({ open: false }).given(shown),
  scene({ open: false, keepMounted: true }),
  scene({ open: true, positionMethod: "fixed" }),
  scene({ open: false, keepMounted: true, topLayer: false }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      const element = drawn.query(Locator.testId(part));

      if (element !== undefined) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the attributes PreviewCardStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };

  const placed = {
    "data-side": ["bottom", "inline-end", "inline-start", "left", "right", "top"],
    "data-align": ["center", "end", "start"],
  };

  const instant = { "data-instant": ["dismiss", "focus"] };
  const found = seen();

  // data-preview-card-trigger is how the card finds its triggers: it holds the portal's id.
  const own = [scene({ open: true }).get(Locator.testId("portal")).attrs?.["id"]];

  expect(own).toEqual([expect.stringMatching(/\S/)]);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes PreviewCard's view writes changed. Read each State in src/preview-card-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    trigger: { "data-popup-open": [""], "data-preview-card-trigger": own },
    portal: {},
    backdrop: { ...open, ...transition },
    positioner: { ...open, ...placed, ...instant, "data-anchor-hidden": [""] },
    popup: { ...open, ...transition, ...placed, ...instant },
    arrow: { ...open, ...placed, "data-uncentered": [""] },
    // The direction is whatever the Model holds: the browser measures it.
    viewport: {
      ...instant,
      "data-transitioning": [""],
      "data-activation-direction": ["left up"],
    },
  });
});

it("@effect/ui-kit writes inline what PreviewCard's parts own, and the custom properties they document", () => {
  const found = seen();

  // The portal takes no styles: its whole box is reset inline.
  const styled = parts.filter((part) => part !== "portal");

  expect(Object.fromEntries(styled.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"PreviewCard">()({
      trigger: [],
      backdrop: ["pointerEvents"],
      positioner: ["position", "inset", "margin"],
      popup: [],
      arrow: ["position", "left", "top"],
      viewport: [],
    }),
  );

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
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

  // What PreviewCardStyle leaves the portal without styles for.
  for (const props of [
    { open: true },
    { open: true, positionMethod: "fixed" },
    { open: false, keepMounted: true, topLayer: false },
  ] as const) {
    const found = observed();

    found.add(scene(props).get(Locator.testId("portal")));

    expect(found.inline()).toEqual(reset);
  }
});

// PreviewCardTrigger is a view function, so a component of the test's own draws it.
const Article = Html.component({
  name: "Article",
  props: Schema.Struct({ open: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    PreviewCardTrigger(h, { props: { ...h.props, popupId: "card" } }).attr(
      "data-testid",
      "trigger",
    ),
});

it("@effect/ui-kit writes on a PreviewCardTrigger what it writes on the trigger part, and nothing inline", () => {
  const found = observed();

  for (const props of [{ open: false }, { open: true }]) {
    found.add(Scene.start(Article, props).get(Locator.testId("trigger")));
  }

  expect(
    found.data(),
    "The attributes PreviewCardTrigger writes changed. PreviewCardStyle.styledTrigger reads the trigger part's State from them.",
  ).toEqual({
    "data-popup-open": [""],
    // The card's id, which the card finds its triggers by.
    "data-preview-card-trigger": ["card"],
  });

  expect({ trigger: found.inline() }).toEqual(writes<"PreviewCard">()({ trigger: [] }));
});
