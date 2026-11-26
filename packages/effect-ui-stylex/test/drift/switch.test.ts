// What SwitchStyle relies on that no type shows: the data attributes @effect/ui-kit's Switch
// writes on its parts, which State is read from, and that it writes no inline declaration a part's
// styles would lose to. Switch is a view function, so a component of the test's own draws it.
// test/types/parts.ts checks the parts.
import { Switch, type SwitchProps } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "thumb"] as const;

const Settings = Html.component({
  name: "Settings",
  props: Schema.Struct({
    checked: Schema.Boolean,
    disabled: Schema.optional(Schema.Boolean),
    readOnly: Schema.optional(Schema.Boolean),
    required: Schema.optional(Schema.Boolean),
    name: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Switch(h, {
      props: h.props,
      view: (switchParts) =>
        switchParts
          .root(h.button.attr("data-testid", "root"))
          .children(switchParts.thumb(h.span.attr("data-testid", "thumb"))),
    }),
});

const scenes = (): ReadonlyArray<SwitchProps> => [
  { checked: false },
  { checked: true, name: "notify" },
  { checked: false, disabled: true },
  { checked: false, readOnly: true },
  { checked: true, required: true },
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const props of scenes()) {
    const scene = Scene.start(Settings, props);

    for (const part of parts) found[part]?.add(scene.get(Locator.testId(part)));
  }

  return found;
};

it("@effect/ui-kit writes the data attributes SwitchStyle's State is read from", () => {
  const state = {
    "data-checked": [""],
    "data-unchecked": [""],
    "data-disabled": [""],
    "data-readonly": [""],
    "data-required": [""],
  };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Switch writes changed. Read State in src/switch-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ root: state, thumb: state });
});

it("@effect/ui-kit writes no inline style on Switch's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Switch">()({ root: [], thumb: [] }),
  );
});
