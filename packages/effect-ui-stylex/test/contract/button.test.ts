import { Button } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ButtonStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each flag's style sets its own property, so StyleX keeps the class of every flag that is on.
const s = stylex.create({
  base: { color: "black", padding: 4 },
  disabled: { opacity: 0.5 },
  wide: { padding: 8 },
});

const look = {
  root: (state) => [s.base, state.disabled && s.disabled],
} satisfies ButtonStyle.Styles;

const Save = ButtonStyle.styled(Button, look);

const WideSave = ButtonStyle.styled(Button, look, { root: s.wide });

const Unstyled = ButtonStyle.styled(Button);

const Props = Schema.Struct({
  disabled: Schema.Boolean,
  focusableWhenDisabled: Schema.Boolean,
});

const Form = Html.component({
  name: "Form",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Save(h, { props: h.props }).attr("data-testid", "save").children("Save"),
      // The app's own builder, found by what it holds, and its own classes: one on that builder,
      // replaced by one chained after.
      Save(h, {
        props: h.props,
        element: h.button.class("before").attrs({ "data-testid": "chained", form: "editor" }),
      }).class("after"),
      Save(h).attr("data-testid", "bare"),
      WideSave(h, { props: h.props }).attr("data-testid", "wide"),
      Unstyled(h, { props: h.props }).attr("data-testid", "unstyled"),
    ),
});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

describe("ButtonStyle.styled", () => {
  it("styles the button by the disabled prop, focusable or not", () => {
    const scene = Scene.start(Form, { disabled: false, focusableWhenDisabled: false });

    expect(classes(scene, "save")).toEqual(tokensOf(s.base));

    scene.props({ disabled: true, focusableWhenDisabled: false });
    expect(classes(scene, "save")).toEqual(tokensOf(s.base, s.disabled));

    scene.props({ disabled: true, focusableWhenDisabled: true });
    expect(classes(scene, "save")).toEqual(tokensOf(s.base, s.disabled));
  });

  it("styles the builder the app passes as element, with what that builder holds", () => {
    const scene = Scene.start(Form, { disabled: true, focusableWhenDisabled: false });

    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ form: "editor" });
    expect(scene.get(Locator.testId("save")).attrs).not.toHaveProperty("form");
  });

  it("keeps its class beside the one the app chains after the call", () => {
    const scene = Scene.start(Form, { disabled: true, focusableWhenDisabled: false });

    expect(classes(scene, "chained")).toEqual(["after", ...tokensOf(s.base, s.disabled)].sort());
  });

  it("styles a button called with no options", () => {
    const scene = Scene.start(Form, { disabled: true, focusableWhenDisabled: false });

    expect(classes(scene, "bare")).toEqual(tokensOf(s.base));
  });

  it("writes no class attribute where no style applies", () => {
    const scene = Scene.start(Form, { disabled: true, focusableWhenDisabled: false });

    expect(scene.get(Locator.testId("unstyled")).attrs).not.toHaveProperty("class");
    expect(scene.get(Locator.testId("save")).attrs).toHaveProperty("class");
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(Form, { disabled: true, focusableWhenDisabled: false });

    // One padding class, the later layer's, with the earlier layer's other properties.
    expect(classes(scene, "wide")).toEqual(tokensOf(s.base, s.disabled, s.wide));
    expect(tokensOf(s.base, s.wide)).not.toEqual(tokensOf(s.base));
    expect(tokensOf(s.base, s.wide)).toHaveLength(tokensOf(s.base).length);
  });
});
