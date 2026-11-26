// What CollapsibleStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Collapsible writes on each part, which the State types are read from, and the
// inline declarations it writes on the panel, which `Leaves` names. test/types/parts.ts checks the
// parts.
import { Collapsible } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "trigger", "panel"] as const;

const scene = (props: Parameters<typeof Collapsible.init>[0]) =>
  Scene.start(Collapsible, props, {
    elements: Html,
    view: (collapsible, h) =>
      collapsible
        .root(h.div.attr("data-testid", "root"))
        .children(
          collapsible.trigger(h.button.attr("data-testid", "trigger")),
          collapsible.panel(h.div.attr("data-testid", "panel")),
        ),
  });

const closed = initialModel(Collapsible, { open: false });

const shown = { ...closed, mounted: true, started: true };

// Every state the view draws a part in: open on the first render, its first frame open, open and
// measured, closing, opened by find-in-page, closed, disabled, and closed but kept in the page in
// each of the three ways.
const scenes = () => [
  scene({ open: true }),
  scene({ open: true }).given(closed),
  scene({ open: true }).given({ ...shown, size: { height: 120, width: 300 } }),
  scene({ open: false }).given({ ...shown, ending: true }),
  scene({ open: true }).given({ ...shown, instant: true }),
  scene({ open: false }),
  scene({ open: true, disabled: true }),
  scene({ open: false, keepMounted: true }),
  scene({ open: false, keepMounted: "css" }),
  scene({ open: false, hiddenUntilFound: true }),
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

it("@effect/ui-kit writes the data attributes CollapsibleStyle's states are read from", () => {
  const state = {
    "data-open": [""],
    "data-closed": [""],
    "data-disabled": [""],
    "data-starting-style": [""],
    "data-ending-style": [""],
  };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Collapsible's view writes changed. Read each State in src/collapsible-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    root: state,
    trigger: {
      "data-panel-open": [""],
      "data-disabled": [""],
      "data-starting-style": [""],
      "data-ending-style": [""],
    },
    panel: state,
  });
});

it("@effect/ui-kit's view writes inline on the panel only what skips its transition", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Collapsible">()({
      root: [],
      trigger: [],
      panel: ["animationDuration", "animationName", "transitionDuration"],
    }),
  );
});

it("@effect/ui-kit writes the panel's size as the custom properties its Styles documents", () => {
  expect(seen()["panel"]?.custom()).toEqual([
    "--collapsible-panel-height",
    "--collapsible-panel-width",
  ]);
});

it("@effect/ui-kit skips the panel's transition only where the panel's Styles says it does", () => {
  const style = (drawn: ReturnType<typeof scene>) =>
    drawn.get(Locator.testId("panel")).attrs?.["style"];

  const sized = "--collapsible-panel-height:auto;--collapsible-panel-width:auto";

  expect(style(scene({ open: true }))).toBe(`${sized};animation-name:none`);
  expect(style(scene({ open: true }).given(closed))).toBe(`${sized};animation-name:none`);
  expect(style(scene({ open: true }).given(shown))).toBe(sized);
  expect(style(scene({ open: false }).given({ ...shown, ending: true }))).toBe(sized);
  expect(style(scene({ open: true }).given({ ...shown, instant: true }))).toBe(
    `${sized};transition-duration:0s;animation-duration:0s`,
  );
});
