// What FieldsetStyle relies on that no type shows: the data attribute the view of
// @effect/ui-kit's Fieldset writes on each part, which State is read from, and that it writes no
// inline declaration a part's styles would lose to. test/types/parts.ts checks the parts.
import { Fieldset } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "legend"] as const;

const scene = (props: Parameters<typeof Fieldset.init>[0]) =>
  Scene.start(Fieldset, props, {
    elements: Html,
    view: (fieldset, h) =>
      fieldset
        .root(h.fieldset.attr("data-testid", "root"))
        .children(fieldset.legend(h.div.attr("data-testid", "legend"))),
  });

// Every state the view draws a part in: enabled, disabled by its own prop, and disabled by a
// fieldset around it.
const scenes = () => [
  scene({}),
  scene({ disabled: true }),
  scene({}).shared(Fieldset, { disabled: true }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) found[part]?.add(drawn.get(Locator.testId(part)));
  }

  return found;
};

it("@effect/ui-kit writes the data attribute FieldsetStyle's State is read from", () => {
  const state = { "data-disabled": [""] };
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Fieldset's view writes changed. Read State in src/fieldset-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ root: state, legend: state });

  // The flag is absent on an enabled fieldset, so the record above holds both states.
  expect(scene({}).get(Locator.testId("root")).attrs).not.toHaveProperty("data-disabled");
  expect(
    scene({}).shared(Fieldset, { disabled: true }).get(Locator.testId("legend")).attrs,
  ).toHaveProperty("data-disabled");
});

it("@effect/ui-kit's view writes no inline style on Fieldset's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Fieldset">()({ root: [], legend: [] }),
  );
});
