import { ToggleGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ToggleGroupStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's, each flag's and each orientation's style sets its own property, so StyleX keeps
// the class of every flag that is on, and a part that got the other part's styles shows.
const s = stylex.create({
  root: { display: "flex", gap: 4 },
  item: { padding: 8 },
  horizontal: { flexDirection: "row" },
  vertical: { flexDirection: "column" },
  rootDisabled: { cursor: "not-allowed" },
  multiple: { flexWrap: "wrap" },
  pressed: { fontWeight: 700 },
  itemDisabled: { opacity: 0.5 },
});

const look = {
  root: (state) => [
    s.root,
    s[state.orientation],
    state.disabled && s.rootDisabled,
    state.multiple && s.multiple,
  ],
  item: (state) => [s.item, state.pressed && s.pressed, state.disabled && s.itemDisabled],
} satisfies ToggleGroupStyle.Styles;

const Alignment = ToggleGroupStyle.styled(ToggleGroup, look);

// A second styles object that sets, on each part, a property the first sets there.
const later = stylex.create({ root: { gap: 8 }, item: { padding: 12 } });

const Relooked = ToggleGroupStyle.styled(ToggleGroup, look, {
  root: later.root,
  item: later.item,
});

const values = ["left", "center", "right"] as const;

const items = [{ value: "left" }, { value: "center", disabled: true }, { value: "right" }];

const Props = Schema.Struct({
  value: Schema.Array(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  multiple: Schema.optional(Schema.Boolean),
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
});

const editor = (Styled: typeof Alignment) =>
  Html.component({
    name: "Editor",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: { ...h.props, items },
        onEmit: () => undefined,
        view: (toggleGroup) =>
          toggleGroup.root(h.div.attr("data-testid", "root")).children(
            values.map((value) =>
              // The app's own classes: one on the builder it passes in, replaced by one chained
              // after.
              toggleGroup
                .item({ element: h.button.class("before").attr("data-testid", value), value })
                .class("after")
                .children(value),
            ),
          ),
      }),
  });

const Editor = editor(Alignment);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// An item's classes, without the class the app chained on the part's result.
const itemClasses = (scene: Scene.Steps.Any, value: (typeof values)[number]) =>
  classes(scene, value).filter((token) => token !== "after");

describe("ToggleGroupStyle.styled", () => {
  it.each([
    { props: { value: [] }, on: [s.horizontal] },
    { props: { value: [], orientation: "vertical" }, on: [s.vertical] },
    {
      props: { value: [], orientation: "horizontal", multiple: true },
      on: [s.horizontal, s.multiple],
    },
    { props: { value: [], disabled: true }, on: [s.horizontal, s.rootDisabled] },
  ] as const)("styles the root for $props", ({ props, on }) => {
    const scene = Scene.start(Editor, props);

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, on));
  });

  it("styles each item by whether it is pressed and disabled", () => {
    const scene = Scene.start(Editor, { value: ["left", "center"], multiple: true });

    expect(itemClasses(scene, "left")).toEqual(tokensOf(s.item, s.pressed));
    expect(itemClasses(scene, "center")).toEqual(tokensOf(s.item, s.pressed, s.itemDisabled));
    expect(itemClasses(scene, "right")).toEqual(tokensOf(s.item));

    scene.props({ value: ["right"], disabled: true });
    expect(itemClasses(scene, "left")).toEqual(tokensOf(s.item, s.itemDisabled));
    expect(itemClasses(scene, "right")).toEqual(tokensOf(s.item, s.pressed, s.itemDisabled));
  });

  it("keeps an item's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Editor, { value: ["left"] });

    expect(classes(scene, "left")).toEqual(["after", ...tokensOf(s.item, s.pressed)].sort());
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(editor(Relooked), { value: ["left"] });

    // One class for the property both layers set, the later layer's, with the earlier layer's
    // other properties.
    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.horizontal, later.root));
    expect(itemClasses(scene, "left")).toEqual(tokensOf(later.item, s.pressed));

    for (const part of ["root", "item"] as const) {
      expect(tokensOf(s[part], later[part])).not.toEqual(tokensOf(s[part]));
      expect(tokensOf(s[part], later[part])).toHaveLength(tokensOf(s[part]).length);
    }
  });
});
