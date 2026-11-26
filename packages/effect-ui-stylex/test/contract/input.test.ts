import { Input } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { InputStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// The flag's style sets its own property, so StyleX keeps its class beside the base style's.
const s = stylex.create({
  base: { color: "black", padding: 4 },
  disabled: { opacity: 0.5 },
  wide: { padding: 8 },
});

const look = {
  root: (state) => [s.base, state.disabled && s.disabled],
} satisfies InputStyle.Styles;

const Name = InputStyle.styled(Input, look);

const WideName = InputStyle.styled(Input, look, { root: s.wide });

const Props = Schema.Struct({ value: Schema.String, disabled: Schema.optional(Schema.Boolean) });

const Profile = Html.component({
  name: "Profile",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Name(h, { props: h.props }).attr("data-testid", "name"),
      // The app's own builder, found by what it holds, and its own classes: one on that builder,
      // replaced by one chained after.
      Name(h, {
        props: h.props,
        element: h.input.class("before").attrs({ "data-testid": "chained", name: "email" }),
      }).class("after"),
      WideName(h, { props: h.props }).attr("data-testid", "wide"),
    ),
});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

describe("InputStyle.styled", () => {
  it("styles the input by the disabled prop", () => {
    const scene = Scene.start(Profile, { value: "Ada" });

    expect(classes(scene, "name")).toEqual(tokensOf(s.base));

    scene.props({ value: "Ada", disabled: true });
    expect(classes(scene, "name")).toEqual(tokensOf(s.base, s.disabled));
  });

  it("styles the builder the app passes as element, with what that builder holds", () => {
    const scene = Scene.start(Profile, { value: "Ada", disabled: true });

    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ name: "email" });
    expect(scene.get(Locator.testId("name")).attrs).not.toHaveProperty("name");
  });

  it("keeps its class beside the one the app chains after the call", () => {
    const scene = Scene.start(Profile, { value: "Ada", disabled: true });

    expect(classes(scene, "chained")).toEqual(["after", ...tokensOf(s.base, s.disabled)].sort());
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(Profile, { value: "Ada", disabled: true });

    // One padding class, the later layer's, with the earlier layer's other properties.
    expect(classes(scene, "wide")).toEqual(tokensOf(s.base, s.disabled, s.wide));
    expect(tokensOf(s.base, s.wide)).not.toEqual(tokensOf(s.base));
    expect(tokensOf(s.base, s.wide)).toHaveLength(tokensOf(s.base).length);
  });
});
