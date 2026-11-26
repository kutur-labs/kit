// What CheckboxStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Checkbox writes on each part, which the State types are read from, and that it
// writes no inline declaration a part's styles would lose to. test/types/parts.ts checks the
// parts.
import { Checkbox } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "indicator"] as const;

const scene = (props: Parameters<typeof Checkbox.init>[0]) =>
  Scene.start(Checkbox, props, {
    elements: Html,
    view: (checkbox, h) =>
      checkbox
        .root(h.button.attr("data-testid", "root"))
        .children(checkbox.indicator(h.span.attr("data-testid", "indicator"))),
  });

// Every state the view draws a part in. An indeterminate checkbox is drawn the same ticked or not.
const scenes = () => [
  scene({}),
  scene({ checked: true, name: "terms" }),
  scene({ checked: true, indeterminate: true }),
  scene({ indeterminate: true }),
  scene({ disabled: true }),
  scene({ readOnly: true }),
  scene({ required: true }),
  scene({ parent: true }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) found[part]?.add(drawn.get(Locator.testId(part)));
  }

  return found;
};

it("@effect/ui-kit writes the data attributes CheckboxStyle's states are read from", () => {
  const state = {
    "data-checked": [""],
    "data-unchecked": [""],
    "data-indeterminate": [""],
    "data-disabled": [""],
    "data-readonly": [""],
    "data-required": [""],
  };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Checkbox's view writes changed. Read each State in src/checkbox-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ root: { ...state, "data-parent": [""] }, indicator: state });
});

it("@effect/ui-kit marks an indeterminate Checkbox neither checked nor unchecked", () => {
  for (const checked of [true, false]) {
    const { attrs } = scene({ checked, indeterminate: true }).get(Locator.testId("root"));

    expect(attrs).toHaveProperty("data-indeterminate");
    expect(attrs).not.toHaveProperty("data-checked");
    expect(attrs).not.toHaveProperty("data-unchecked");
  }

  expect(scene({ checked: true }).get(Locator.testId("root")).attrs).toHaveProperty("data-checked");
});

it("@effect/ui-kit's view writes no inline style on Checkbox's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Checkbox">()({ root: [], indicator: [] }),
  );
});
