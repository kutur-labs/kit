// What InputStyle relies on that no type shows: the data attribute @effect/ui-kit's Input writes,
// which State is read from, and that it writes no inline declaration the styles would lose to.
// Input is a view function, so a component of the test's own draws it.
import { Input } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const Profile = Html.component({
  name: "Profile",
  props: Schema.Struct({ value: Schema.String, disabled: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => Input(h, { props: h.props }).attr("data-testid", "root"),
});

const seen = () => {
  const found = observed();

  for (const props of [{ value: "" }, { value: "Ada" }, { value: "Ada", disabled: true }]) {
    found.add(Scene.start(Profile, props).get(Locator.testId("root")));
  }

  return found;
};

it("@effect/ui-kit writes the data attribute InputStyle's State is read from", () => {
  expect(
    seen().data(),
    "The data attributes Input writes changed. Read State in src/input-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ "data-disabled": [""] });
});

it("@effect/ui-kit writes no inline style on an Input, which owns nothing", () => {
  expect({ root: seen().inline() }).toEqual(writes<"Input">()({ root: [] }));
});
