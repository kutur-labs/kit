// What DateFieldStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's DateField writes on its input, which State is read from, and that it writes no
// inline declaration the input's styles would lose to. test/types/parts.ts checks the parts.
import { DateField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

type Props = Parameters<typeof DateField.init>[0];

const scene = (props: Omit<Props, "value">) =>
  Scene.start(
    DateField,
    { ...props, value: null, locale: "en-GB" },
    {
      elements: Html,
      view: (dateField, h) => h.div(dateField.input(h.input.attr("data-testid", "input"))),
    },
  );

// Every state the view draws the input in, with and without the hidden form input beside it.
const scenes = () => [
  scene({}),
  scene({ name: "due" }),
  scene({ disabled: true }),
  scene({ readOnly: true }),
  scene({ required: true }),
];

const seen = () => {
  const found = observed();

  for (const drawn of scenes()) found.add(drawn.get(Locator.testId("input")));

  return found;
};

it("@effect/ui-kit writes the data attributes DateFieldStyle's State is read from", () => {
  expect(
    seen().data(),
    "The data attributes DateField's view writes on its input changed. Read State in src/date-field-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ "data-disabled": [""], "data-readonly": [""], "data-required": [""] });
});

it("@effect/ui-kit's view writes no inline style on DateField's input, which owns nothing", () => {
  expect({ input: seen().inline() }).toEqual(writes<"DateField">()({ input: [] }));
});

it("@effect/ui-kit draws the input in a span of its own with display: contents", () => {
  const drawn = scene({ name: "due" });
  const [wrapper] = drawn.root.children ?? [];

  expect(
    { tag: wrapper?.tag, style: wrapper?.attrs?.["style"] },
    "DateField no longer wraps its input as the TSDoc of Styles.input in src/date-field-style.ts says.",
  ).toEqual({ tag: "span", style: "display:contents" });

  expect(wrapper?.children).toContain(drawn.get(Locator.testId("input")));
});
