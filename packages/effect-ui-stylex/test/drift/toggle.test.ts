// What ToggleStyle relies on that no type shows: the data attributes @effect/ui-kit's Toggle
// writes, which State is read from, and that it writes no inline declaration the styles would
// lose to. Toggle is a view function, so a component of the test's own draws it.
import { Toggle } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const Editor = Html.component({
  name: "Editor",
  props: Schema.Struct({ pressed: Schema.Boolean, disabled: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => Toggle(h, { props: h.props }).attr("data-testid", "root"),
});

const seen = () => {
  const found = observed();

  for (const props of [
    { pressed: false },
    { pressed: true },
    { pressed: false, disabled: true },
    { pressed: true, disabled: true },
  ]) {
    found.add(Scene.start(Editor, props).get(Locator.testId("root")));
  }

  return found;
};

it("@effect/ui-kit writes the data attributes ToggleStyle's State is read from", () => {
  expect(
    seen().data(),
    "The data attributes Toggle writes changed. Read State in src/toggle-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ "data-disabled": [""], "data-pressed": [""] });
});

it("@effect/ui-kit writes no inline style on a Toggle, which owns nothing", () => {
  expect({ root: seen().inline() }).toEqual(writes<"Toggle">()({ root: [] }));
});
