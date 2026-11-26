import { Checkbox, CheckboxGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { CheckboxStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { color: "black" },
  indicator: { display: "grid" },
  checked: { fontWeight: 700 },
  indeterminate: { fontStyle: "italic" },
  disabled: { opacity: 0.5 },
  readOnly: { cursor: "default" },
  required: { textDecorationLine: "underline" },
  parent: { borderStyle: "double" },
});

const flags = (state: CheckboxStyle.State) => [
  state.checked && s.checked,
  state.indeterminate && s.indeterminate,
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
  state.required && s.required,
];

const look = {
  root: (state) => [s.root, flags(state), state.parent && s.parent],
  indicator: (state) => [s.indicator, flags(state)],
} satisfies CheckboxStyle.Styles;

const Terms = CheckboxStyle.styled(Checkbox, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({ root: { color: "navy" }, indicator: { display: "flex" } });

const Relooked = CheckboxStyle.styled(Checkbox, look, {
  root: later.root,
  indicator: later.indicator,
});

const Props = Schema.Struct({
  checked: Schema.optional(Schema.Boolean),
  indeterminate: Schema.optional(Schema.Boolean),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  parent: Schema.optional(Schema.Boolean),
  value: Schema.optional(Schema.String),
});

const signup = (Styled: typeof Terms) =>
  Html.component({
    name: "Signup",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (checkbox) =>
          // The app's own classes: one on the builder it passes in, replaced by one chained after.
          checkbox
            .root(h.button.class("before").attr("data-testid", "root"))
            .class("after")
            .children(checkbox.indicator(h.span.attr("data-testid", "indicator"))),
      }),
  });

const Signup = signup(Terms);

const root = Locator.testId("root");

const indicator = Locator.testId("indicator");

// The root's classes, without the class the app chained on the part's result.
const rootClasses = (scene: Scene.Steps.Any) =>
  classesOf(scene.get(root)).filter((token) => token !== "after");

describe("CheckboxStyle.styled", () => {
  it.each([
    { props: {}, on: [] },
    { props: { checked: true }, on: [s.checked] },
    { props: { checked: true, indeterminate: true }, on: [s.indeterminate] },
    { props: { checked: false, indeterminate: true }, on: [s.indeterminate] },
    { props: { checked: false, disabled: true }, on: [s.disabled] },
    { props: { checked: false, readOnly: true }, on: [s.readOnly] },
    { props: { checked: true, required: true }, on: [s.checked, s.required] },
  ])("styles the root and the indicator for $props", ({ props, on }) => {
    const scene = Scene.start(Signup, props);

    expect(rootClasses(scene)).toEqual(tokensOf(s.root, on));
    expect(classesOf(scene.get(indicator))).toEqual(tokensOf(s.indicator, on));
  });

  it("styles the root alone as a group's parent", () => {
    const scene = Scene.start(Signup, { parent: true });

    expect(rootClasses(scene)).toEqual(tokensOf(s.root, s.parent));
    expect(classesOf(scene.get(indicator))).toEqual(tokensOf(s.indicator));
  });

  it("styles a member by what its group decided, whatever its own props say", () => {
    const scene = Scene.start(Signup, { value: "news", checked: false }).shared(CheckboxGroup, {
      value: ["news"],
      disabled: true,
      name: null,
      parent: null,
    });

    expect(rootClasses(scene)).toEqual(tokensOf(s.root, s.checked, s.disabled));
    expect(classesOf(scene.get(indicator))).toEqual(tokensOf(s.indicator, s.checked, s.disabled));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(signup(Relooked), { checked: true });

    expect(rootClasses(scene)).toEqual(tokensOf(later.root, s.checked));
    expect(classesOf(scene.get(indicator))).toEqual(tokensOf(later.indicator, s.checked));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "indicator"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the root's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Signup, { checked: true });

    expect(classesOf(scene.get(root))).toEqual(["after", ...tokensOf(s.root, s.checked)].sort());
  });
});
