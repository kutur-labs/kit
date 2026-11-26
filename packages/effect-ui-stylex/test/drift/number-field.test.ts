// What NumberFieldStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's NumberField writes on each part, which State is read from, and the inline
// declarations it writes, which `Owns` keeps out of the parts' styles. test/types/parts.ts checks
// the parts, and test/browser/number-field.test.ts what the scrub area's mount writes.
import { NumberField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
  "root",
  "group",
  "input",
  "decrement",
  "increment",
  "scrubArea",
  "scrubAreaCursor",
] as const;

const scene = (props: Parameters<typeof NumberField.init>[0], capped = false) =>
  Scene.start(
    NumberField,
    { ...props, locale: "en-US" },
    {
      elements: Html,
      view: (numberField, h) =>
        numberField.root(h.div.attr("data-testid", "root")).children(
          numberField
            .scrubArea({ element: h.label.attr("data-testid", "scrubArea") })
            .children(numberField.scrubAreaCursor(h.span.attr("data-testid", "scrubAreaCursor"))),
          numberField.group(h.div.attr("data-testid", "group")).children(
            numberField.decrement({ element: h.button.attr("data-testid", "decrement") }),
            numberField.input(h.input.attr("data-testid", "input")),
            numberField.increment({
              element: h.button.attr("data-testid", "increment"),
              disabled: capped,
            }),
          ),
        ),
    },
  );

const dragging = { ...initialModel(NumberField, { value: 5 }), scrubbing: true, cursor: true };

// Every state the view draws a part in: at rest, with each prop that shows, at a bound, with one
// button disabled on its own, and scrubbed with the pointer locked, which draws the cursor in
// each of those states too.
const scenes = () => [
  scene({ value: 5, name: "amount" }),
  scene({ value: 10, max: 10 }),
  scene({ value: 5 }, true),
  scene({ value: 5 }).given(dragging),
  scene({ value: 5, disabled: true }).given(dragging),
  scene({ value: 5, readOnly: true }).given(dragging),
  scene({ value: 5, required: true }).given(dragging),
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

it("@effect/ui-kit writes the data attributes NumberFieldStyle's State is read from", () => {
  const state = {
    "data-disabled": [""],
    "data-readonly": [""],
    "data-required": [""],
    "data-scrubbing": [""],
  };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes NumberField's view writes changed. Read State in src/number-field-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual(Object.fromEntries(parts.map((part) => [part, state])));
});

it("@effect/ui-kit writes inline what NumberField's parts own", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"NumberField">()({
      root: [],
      group: [],
      input: [],
      decrement: ["userSelect", "WebkitUserSelect"],
      increment: ["userSelect", "WebkitUserSelect"],
      scrubArea: ["touchAction", "userSelect", "WebkitUserSelect"],
      scrubAreaCursor: ["position", "inset", "margin", "pointerEvents"],
    }),
  );
});

it("@effect/ui-kit draws the scrub cursor as a manual popover", () => {
  expect(
    scene({ value: 5 }).given(dragging).get(Locator.testId("scrubAreaCursor")).attrs?.["popover"],
    "The scrub cursor is no longer a popover, so it no longer has the box src/number-field-style.ts resets with popoverBox.reset. Take the rule off the part.",
  ).toBe("manual");
});
