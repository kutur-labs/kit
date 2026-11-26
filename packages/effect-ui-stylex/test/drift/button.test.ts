// What ButtonStyle relies on that no type shows: the data attribute @effect/ui-kit's Button writes,
// which State is read from, and that it writes no inline declaration the styles would lose to.
// Button is a view function, so a component of the test's own draws it.
import { Button } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const Form = Html.component({
  name: "Form",
  props: Schema.Struct({
    disabled: Schema.optional(Schema.Boolean),
    focusableWhenDisabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => Button(h, { props: h.props }).attr("data-testid", "root"),
});

const seen = () => {
  const found = observed();

  for (const props of [{}, { disabled: true }, { disabled: true, focusableWhenDisabled: true }]) {
    found.add(Scene.start(Form, props).get(Locator.testId("root")));
  }

  return found;
};

it("@effect/ui-kit writes the data attribute ButtonStyle's State is read from", () => {
  expect(
    seen().data(),
    "The data attributes Button writes changed. Read State in src/button-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ "data-disabled": [""] });
});

it("@effect/ui-kit writes no inline style on a Button, which owns nothing", () => {
  expect({ root: seen().inline() }).toEqual(writes<"Button">()({ root: [] }));
});
