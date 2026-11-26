// What TooltipStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Tooltip writes on each part, which the State types are read from, and the inline declarations
// it writes, which `Owns` keeps out of the parts' styles. test/types/parts.ts checks the parts,
// and test/browser/popover.test.ts what the mount of every anchored popup writes.
import { Tooltip, TooltipProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["trigger", "positioner", "popup", "arrow"] as const;

const scene = (props: Parameters<typeof Tooltip.init>[0]) =>
  Scene.start(Tooltip, props, {
    elements: Html,
    view: (tooltip, h) =>
      h.div(
        tooltip.trigger(h.button.attr("data-testid", "trigger")),
        tooltip
          .positioner(h.div.attr("data-testid", "positioner"))
          .children(
            tooltip
              .popup(h.div.attr("data-testid", "popup"))
              .children(tooltip.arrow(h.div.attr("data-testid", "arrow"))),
          ),
      ),
  });

const rest = initialModel(Tooltip, { open: false });

// Every state the view draws a part in: open and closed, disabled, on each side and alignment,
// where the browser placed it, each change that skips its transition, replaced by another tooltip
// of its group, without a hoverable popup, and drawn in place.
const scenes = () => [
  scene({ open: true }),
  scene({ open: false }),
  scene({ open: true, disabled: true }),
  scene({ open: true, side: "bottom", align: "start" }),
  scene({ open: true, side: "left", align: "end" }),
  scene({ open: true, side: "right" }),
  scene({ open: true, side: "inline-start" }),
  scene({ open: true, side: "inline-end" }),
  scene({ open: true }).given({
    ...rest,
    placement: { side: "bottom", align: "end", anchorHidden: true, arrowUncentered: true },
  }),
  scene({ open: true }).given({ ...rest, instant: "focus" }),
  scene({ open: false }).given({ ...rest, instant: "dismiss" }),
  scene({ open: false }).shared(TooltipProvider, {
    open: true,
    instant: true,
    turns: [1],
    next: 2,
  }),
  scene({ open: true, disableHoverablePopup: true }),
  scene({ open: false, topLayer: false }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) found[part]?.add(drawn.get(Locator.testId(part)));
  }

  return found;
};

it("@effect/ui-kit writes the attributes TooltipStyle's states are read from", () => {
  const placed = {
    "data-open": [""],
    "data-closed": [""],
    "data-side": ["bottom", "inline-end", "inline-start", "left", "right", "top"],
    "data-align": ["center", "end", "start"],
  };

  // No type of @effect/ui-kit names these, so this is what holds TooltipStyle's list.
  const instant = { "data-instant": ["delay", "dismiss", "focus"] };
  const found = seen();

  // data-tooltip-trigger is how the tooltip finds its trigger: it holds a generated id.
  const own = [
    scene({ open: true }).get(Locator.testId("trigger")).attrs?.["data-tooltip-trigger"],
  ];

  expect(own).toEqual([expect.stringMatching(/\S/)]);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes Tooltip's view writes changed. Read each State in src/tooltip-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    trigger: {
      "data-popup-open": [""],
      "data-trigger-disabled": [""],
      "data-tooltip-trigger": own,
    },
    positioner: { ...placed, "data-anchor-hidden": [""] },
    popup: { ...placed, ...instant },
    arrow: { ...placed, ...instant, "data-uncentered": [""] },
  });
});

it("@effect/ui-kit writes inline what Tooltip's parts own, and the custom properties they document", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Tooltip">()({
      trigger: [],
      positioner: ["position", "inset", "margin", "pointerEvents"],
      popup: [],
      arrow: ["position", "left", "top"],
    }),
  );

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
});

it("@effect/ui-kit draws the positioner as a manual popover, and hides one drawn in place", () => {
  const positioner = (props: Parameters<typeof Tooltip.init>[0]) =>
    scene(props).get(Locator.testId("positioner")).attrs;

  // What TooltipStyle gives the positioner the shared reset for a popover's box for.
  expect(positioner({ open: true })).toMatchObject({ popover: "manual" });
  expect(positioner({ open: false, topLayer: false })).toMatchObject({ hidden: "" });
  expect(positioner({ open: false, topLayer: false })).not.toHaveProperty("popover");
});
