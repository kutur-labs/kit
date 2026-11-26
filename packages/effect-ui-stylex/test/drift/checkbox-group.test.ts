// What CheckboxGroupStyle relies on that no type shows: the data attribute the view of
// @effect/ui-kit's CheckboxGroup writes on the root, which State is read from, and that it writes
// no inline declaration the root's styles would lose to. test/types/parts.ts checks the parts.
import { CheckboxGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const scene = (props: Parameters<typeof CheckboxGroup.init>[0]) =>
  Scene.start(CheckboxGroup, props, {
    elements: Html,
    view: (checkboxGroup, h) => checkboxGroup.root(h.div.attr("data-testid", "root")),
  });

// Every state the view draws the root in: enabled with and without a parent's values, and
// disabled.
const scenes = () => [
  scene({ value: [] }),
  scene({ value: ["apple"], allValues: ["apple", "pear"], name: "fruit" }),
  scene({ value: ["apple"], disabled: true }),
];

const seen = () => {
  const found = observed();

  for (const drawn of scenes()) found.add(drawn.get(Locator.testId("root")));

  return found;
};

it("@effect/ui-kit writes the data attribute CheckboxGroupStyle's State is read from", () => {
  expect(
    seen().data(),
    "The data attributes CheckboxGroup's view writes changed. Read State in src/checkbox-group-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ "data-disabled": [""] });

  // The flag is absent on an enabled group, so the record above holds both states.
  expect(scene({ value: [] }).get(Locator.testId("root")).attrs).not.toHaveProperty(
    "data-disabled",
  );
});

it("@effect/ui-kit's view writes no inline style on CheckboxGroup's root, which owns nothing", () => {
  expect({ root: seen().inline() }).toEqual(writes<"CheckboxGroup">()({ root: [] }));
});
