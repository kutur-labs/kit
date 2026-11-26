import { Switch } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { SwitchStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each flag's style sets its own property, so StyleX keeps the class of every flag that is on.
const s = stylex.create({
  root: { color: "black" },
  thumb: { color: "gray" },
  checked: { fontWeight: 700 },
  disabled: { opacity: 0.5 },
  readOnly: { cursor: "default" },
  required: { textDecorationLine: "underline" },
});

const flags = (state: SwitchStyle.State) => [
  state.checked && s.checked,
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
  state.required && s.required,
];

const look = {
  root: (state) => [s.root, flags(state)],
  thumb: (state) => [s.thumb, flags(state)],
} satisfies SwitchStyle.Styles;

const Notify = SwitchStyle.styled(Switch, look);

// A second styles object that sets, on each part, a property the first sets there.
const later = stylex.create({ root: { color: "navy" }, thumb: { color: "white" } });

const Relooked = SwitchStyle.styled(Switch, look, { root: later.root, thumb: later.thumb });

const Props = Schema.Struct({
  checked: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
});

const settings = (Styled: typeof Notify) =>
  Html.component({
    name: "Settings",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (parts) =>
          // The app's own classes: one on the builder it passes in, replaced by one chained after.
          parts
            .root(h.button.class("before").attr("data-testid", "root"))
            .class("after")
            .children(parts.thumb(h.span.attr("data-testid", "thumb"))),
      }),
  });

const Settings = settings(Notify);

const root = Locator.testId("root");

const thumb = Locator.testId("thumb");

describe("SwitchStyle.styled", () => {
  it.each([
    { props: { checked: false }, on: [] },
    { props: { checked: true }, on: [s.checked] },
    { props: { checked: false, disabled: true }, on: [s.disabled] },
    { props: { checked: false, readOnly: true }, on: [s.readOnly] },
    { props: { checked: true, required: true }, on: [s.checked, s.required] },
  ])("styles the root and the thumb for $props", ({ props, on }) => {
    const scene = Scene.start(Settings, props);

    expect(classesOf(scene.get(root))).toEqual(["after", ...tokensOf(s.root, on)].sort());
    expect(classesOf(scene.get(thumb))).toEqual(tokensOf(s.thumb, on));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(settings(Relooked), { checked: true });

    expect(classesOf(scene.get(root))).toEqual(
      ["after", ...tokensOf(s.root, s.checked, later.root)].sort(),
    );

    expect(classesOf(scene.get(thumb))).toEqual(tokensOf(s.thumb, s.checked, later.thumb));
    // One color class on each, the later object's.
    expect(tokensOf(s.root, later.root)).toEqual(tokensOf(later.root));
    expect(tokensOf(s.thumb, later.thumb)).toEqual(tokensOf(later.thumb));
    expect(tokensOf(later.root)).not.toEqual(tokensOf(s.root));
  });
});
