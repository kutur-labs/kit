import { Toggle } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ToggleStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each flag's style sets its own property, so StyleX keeps the class of every flag that is on.
const s = stylex.create({
  base: { color: "black", padding: 4 },
  pressed: { fontWeight: 700 },
  disabled: { opacity: 0.5 },
  wide: { padding: 8 },
});

const look = {
  root: (state) => [s.base, state.pressed && s.pressed, state.disabled && s.disabled],
} satisfies ToggleStyle.Styles;

const Bold = ToggleStyle.styled(Toggle, look);

const WideBold = ToggleStyle.styled(Toggle, look, { root: s.wide });

const Props = Schema.Struct({ pressed: Schema.Boolean, disabled: Schema.optional(Schema.Boolean) });

const Editor = Html.component({
  name: "Editor",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Bold(h, { props: h.props }).attr("data-testid", "bold").children("B"),
      // The app's own builder, found by what it holds, and its own classes: one on that builder,
      // replaced by one chained after.
      Bold(h, {
        props: h.props,
        element: h.button.class("before").attrs({ "data-testid": "chained", form: "editor" }),
      }).class("after"),
      WideBold(h, { props: h.props }).attr("data-testid", "wide"),
    ),
});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

describe("ToggleStyle.styled", () => {
  it.each([
    { props: { pressed: false }, on: [] },
    { props: { pressed: true }, on: [s.pressed] },
    { props: { pressed: false, disabled: true }, on: [s.disabled] },
    { props: { pressed: true, disabled: true }, on: [s.pressed, s.disabled] },
  ])("styles the toggle for $props", ({ props, on }) => {
    const scene = Scene.start(Editor, props);

    expect(classes(scene, "bold")).toEqual(tokensOf(s.base, on));
  });

  it("styles the builder the app passes as element, with what that builder holds", () => {
    const scene = Scene.start(Editor, { pressed: true });

    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ form: "editor" });
    expect(scene.get(Locator.testId("bold")).attrs).not.toHaveProperty("form");
  });

  it("keeps its class beside the one the app chains after the call", () => {
    const scene = Scene.start(Editor, { pressed: true });

    expect(classes(scene, "chained")).toEqual(["after", ...tokensOf(s.base, s.pressed)].sort());
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(Editor, { pressed: true });

    // One padding class, the later layer's, with the earlier layer's other properties.
    expect(classes(scene, "wide")).toEqual(tokensOf(s.base, s.pressed, s.wide));
    expect(tokensOf(s.base, s.wide)).not.toEqual(tokensOf(s.base));
    expect(tokensOf(s.base, s.wide)).toHaveLength(tokensOf(s.base).length);
  });
});
