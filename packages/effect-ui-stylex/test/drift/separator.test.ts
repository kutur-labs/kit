// What SeparatorStyle relies on that no type shows: the data attribute @effect/ui-kit's Separator
// writes, which State is read from, and that it writes no inline declaration the styles would
// lose to. Separator is a view function, so a component of the test's own draws it.
import { Separator } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const Nav = Html.component({
  name: "Nav",
  props: Schema.Struct({
    orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
    decorative: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Separator(h, {
      props: { orientation: h.props.orientation },
      element: h.div.attr("role", h.props.decorative === true ? "none" : undefined),
    }).attr("data-testid", "root"),
});

const seen = () => {
  const found = observed();

  for (const props of [
    {},
    { orientation: "horizontal" as const },
    { orientation: "vertical" as const },
    { orientation: "vertical" as const, decorative: true },
  ]) {
    found.add(Scene.start(Nav, props).get(Locator.testId("root")));
  }

  return found;
};

it("@effect/ui-kit writes the data attribute SeparatorStyle's State is read from", () => {
  expect(
    seen().data(),
    "The data attributes Separator writes changed. Read State in src/separator-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({ "data-orientation": ["horizontal", "vertical"] });
});

it("@effect/ui-kit writes no inline style on a Separator, which owns nothing", () => {
  expect({ root: seen().inline() }).toEqual(writes<"Separator">()({ root: [] }));
});
