// What ToggleGroupStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's ToggleGroup writes on each part, which the State types are read from, and that
// it writes no inline declaration a part's styles would lose to. test/types/parts.ts checks the
// parts.
import { ToggleGroup, Toolbar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "item"] as const;

const items = [{ value: "left" }, { value: "center", disabled: true }, { value: "right" }];

type Props = Parameters<typeof ToggleGroup.init>[0];

const scene = (props: Omit<Props, "items">) =>
  Scene.start(
    ToggleGroup,
    { ...props, items },
    {
      elements: Html,
      view: (toggleGroup, h) =>
        toggleGroup
          .root(h.div.attr("data-testid", "root"))
          .children(
            items.map(({ value }) =>
              toggleGroup.item({ element: h.button.attr("data-testid", "item"), value }),
            ),
          ),
    },
  );

// A group inside a Toolbar, which disables it, and the group's item of a disabled toolbar item.
const InToolbar = Html.component({
  name: "InToolbar",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Toolbar(h, {
      props: {
        items: [{ value: "left" }, { value: "center" }, { value: "right", disabled: true }],
        disabled: h.props.disabled,
      },
      view: (toolbar) =>
        toolbar.root(h.div).children(
          ToggleGroup(h, {
            props: { value: [], items },
            onEmit: () => undefined,
            view: (toggleGroup) =>
              toggleGroup
                .root(h.div.attr("data-testid", "root"))
                .children(
                  items.map(({ value }) =>
                    toggleGroup.item({ element: h.button.attr("data-testid", "item"), value }),
                  ),
                ),
          }),
        ),
    }),
});

// Every state the view draws a part in: nothing pressed, one and several pressed, vertical,
// disabled, and inside a toolbar, enabled and disabled.
const scenes = () => [
  scene({ value: [] }),
  scene({ value: ["left"], orientation: "horizontal" }),
  scene({ value: ["left", "right"], multiple: true, orientation: "vertical" }),
  scene({ value: ["center"], disabled: true }),
  Scene.start(InToolbar, { disabled: false }),
  Scene.start(InToolbar, { disabled: true }),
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

// Each element's flags, in the order the view draws them.
const flags = (
  drawn: Scene.Steps.Any,
  part: (typeof parts)[number],
  names: ReadonlyArray<string>,
) => drawn.all(Locator.testId(part)).map((element) => names.map((name) => element.attrs?.[name]));

it("@effect/ui-kit writes the data attributes ToggleGroupStyle's states are read from", () => {
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes ToggleGroup's view writes changed. Read each State in src/toggle-group-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({
    root: {
      "data-orientation": ["horizontal", "vertical"],
      "data-disabled": [""],
      "data-multiple": [""],
    },
    item: { "data-pressed": [""], "data-disabled": [""] },
  });
});

it("@effect/ui-kit writes each flag only in its own state", () => {
  const plain = scene({ value: ["left"] });

  expect(flags(plain, "root", ["data-disabled", "data-multiple"])).toEqual([
    [undefined, undefined],
  ]);

  expect(flags(plain, "item", ["data-pressed", "data-disabled"])).toEqual([
    ["", undefined],
    [undefined, ""],
    [undefined, undefined],
  ]);
});

it("a Toolbar around the group disables it, and the group's item of a disabled toolbar item", () => {
  const enabled = Scene.start(InToolbar, { disabled: false });

  expect(flags(enabled, "root", ["data-disabled"])).toEqual([[undefined]]);
  expect(flags(enabled, "item", ["data-disabled"])).toEqual([[undefined], [""], [""]]);

  const disabled = Scene.start(InToolbar, { disabled: true });

  expect(flags(disabled, "root", ["data-disabled"])).toEqual([[""]]);
  expect(flags(disabled, "item", ["data-disabled"])).toEqual([[""], [""], [""]]);
});

it("@effect/ui-kit's view writes no inline style on ToggleGroup's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"ToggleGroup">()({ root: [], item: [] }),
  );
});
