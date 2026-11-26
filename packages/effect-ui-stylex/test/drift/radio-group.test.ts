// What RadioGroupStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's RadioGroup writes on each part, which the State types are read from, and that
// it writes no inline declaration a part's styles would lose to. test/types/parts.ts checks the
// parts.
import { RadioGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "radio", "indicator"] as const;

const items = [{ value: "a" }, { value: "b", disabled: true }, { value: "c", readOnly: true }];

type Props = Parameters<typeof RadioGroup.init>[0];

const scene = (props: Omit<Props, "items">, keepMounted = false) =>
  Scene.start(
    RadioGroup,
    { ...props, items },
    {
      elements: Html,
      view: (radioGroup, h) =>
        radioGroup.root(h.div.attr("data-testid", "root")).children(
          items.map(({ value }) =>
            radioGroup.radio({ element: h.button.attr("data-testid", "radio"), value }).children(
              radioGroup.indicator({
                element: h.span.attr("data-testid", "indicator"),
                value,
                keepMounted,
              }),
            ),
          ),
        ),
    },
  );

// Every state the view draws a part in: at rest with every indicator kept mounted, with each of
// the group's own flags, and moving from one radio to another, which starts one indicator and
// ends the other.
const scenes = () => [
  scene({ value: "a", name: "storage" }, true),
  scene({ value: null }),
  scene({ value: "a", disabled: true }),
  scene({ value: "a", readOnly: true }),
  scene({ value: "a", required: true }),
  scene({ value: "c" }).given({
    ...initialModel(RadioGroup, { value: "a", items }),
    mounted: ["a"],
  }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes RadioGroupStyle's states are read from", () => {
  const group = { "data-disabled": [""], "data-readonly": [""], "data-required": [""] };
  const radio = { ...group, "data-checked": [""], "data-unchecked": [""] };
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes RadioGroup's view writes changed. Read each State in src/radio-group-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    root: group,
    radio,
    indicator: { ...radio, "data-starting-style": [""], "data-ending-style": [""] },
  });
});

it("@effect/ui-kit's view writes no inline style on RadioGroup's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"RadioGroup">()({ root: [], radio: [], indicator: [] }),
  );
});
