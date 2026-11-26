// What FormStyle relies on that no type shows: the view of @effect/ui-kit's Form writes no data
// attribute on the root, so it has no state, and no inline declaration its styles would lose to.
// test/types/parts.ts checks the parts.
import { Form } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const seen = () => {
  const found = observed();

  found.add(
    Scene.start(
      Form,
      {},
      {
        elements: Html,
        view: (form, h) =>
          form.root(h.form.attr("data-testid", "root")).children(h.input.attr("name", "email")),
      },
    ).get(Locator.testId("root")),
  );

  return found;
};

it("@effect/ui-kit writes no data attribute on Form's root, which has no state", () => {
  expect(
    seen().data(),
    "Form's view now writes data attributes. Give the root a State in src/form-style.ts, read from them, and document each as a State field.",
  ).toEqual({});
});

it("@effect/ui-kit's view writes no inline style on Form's root, which owns nothing", () => {
  expect({ root: seen().inline() }).toEqual(writes<"Form">()({ root: [] }));
});
