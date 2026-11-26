// What ToolbarStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Toolbar writes on each part, which the State types are read from, and that it
// writes no inline declaration a part's styles would lose to. test/types/parts.ts checks the
// parts.
import { Toolbar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "group", "button", "link", "input", "separator"] as const;

const items = [
  { value: "bold", group: "format" },
  { value: "italic", group: "format", disabled: true },
  { value: "strike", disabled: true, focusableWhenDisabled: false },
  { value: "help" },
  { value: "search" },
  { value: "replace", disabled: true },
  { value: "goto", disabled: true, focusableWhenDisabled: false },
];

const groups = [{ value: "format" }, { value: "locked", disabled: true }];

type Props = Parameters<typeof Toolbar.init>[0];

const scene = (props: Omit<Props, "items" | "groups">) =>
  Scene.start(
    Toolbar,
    { ...props, items, groups },
    {
      elements: Html,
      view: (toolbar, h) =>
        toolbar.root(h.div.attr("data-testid", "root")).children(
          toolbar.group({ element: h.div.attr("data-testid", "group"), value: "format" }).children(
            toolbar.button({ element: h.button.attr("data-testid", "button"), value: "bold" }),
            toolbar.button({
              element: h.button.attr("data-testid", "button"),
              value: "italic",
            }),
          ),
          toolbar.group({ element: h.div.attr("data-testid", "group"), value: "locked" }),
          toolbar.button({ element: h.button.attr("data-testid", "button"), value: "strike" }),
          toolbar.separator(h.div.attr("data-testid", "separator")),
          toolbar.link({ element: h.a.attr("data-testid", "link"), value: "help" }),
          toolbar.input({ element: h.input.attr("data-testid", "input"), value: "search" }),
          toolbar.input({ element: h.input.attr("data-testid", "input"), value: "replace" }),
          toolbar.input({ element: h.input.attr("data-testid", "input"), value: "goto" }),
        ),
    },
  );

// Every state the view draws a part in: both orientations, and a disabled toolbar.
const scenes = () => [
  scene({}),
  scene({ orientation: "horizontal" }),
  scene({ orientation: "vertical" }),
  scene({ disabled: true }),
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

// Each element's attributes of these names, in the order the view draws them.
const flags = (
  drawn: Scene.Steps.Any,
  part: (typeof parts)[number],
  names: ReadonlyArray<string>,
) => drawn.all(Locator.testId(part)).map((element) => names.map((name) => element.attrs?.[name]));

it("@effect/ui-kit writes the data attributes ToolbarStyle's states are read from", () => {
  const orientation = { "data-orientation": ["horizontal", "vertical"] };
  const disabled = { "data-disabled": [""] };
  const focusable = { "data-focusable": [""] };
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Toolbar's view writes changed. Read each State in src/toolbar-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({
    root: { ...orientation, ...disabled },
    group: { ...orientation, ...disabled },
    button: { ...orientation, ...disabled, ...focusable },
    link: orientation,
    input: { ...orientation, ...disabled, ...focusable },
    separator: orientation,
  });
});

it("@effect/ui-kit writes each flag only in its own state, and the separator's orientation across the toolbar's", () => {
  const plain = scene({});
  const state = ["data-disabled", "data-focusable"];

  expect(flags(plain, "root", ["data-orientation", "data-disabled"])).toEqual([
    ["horizontal", undefined],
  ]);
  // The group of a disabled entry, beside one that follows the toolbar.
  expect(flags(plain, "group", ["data-disabled"])).toEqual([[undefined], [""]]);
  // Enabled, disabled and focusable, disabled and not focusable.
  expect(flags(plain, "button", state)).toEqual([
    [undefined, ""],
    ["", ""],
    ["", undefined],
  ]);
  expect(flags(plain, "input", state)).toEqual([
    [undefined, ""],
    ["", ""],
    ["", undefined],
  ]);
  expect(flags(plain, "separator", ["data-orientation"])).toEqual([["vertical"]]);
  expect(flags(scene({ orientation: "vertical" }), "separator", ["data-orientation"])).toEqual([
    ["horizontal"],
  ]);
});

it("@effect/ui-kit's view writes no inline style on Toolbar's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Toolbar">()({ root: [], group: [], button: [], link: [], input: [], separator: [] }),
  );
});
