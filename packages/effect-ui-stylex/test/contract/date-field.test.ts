import { DateField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { DateFieldStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each flag's style sets its own property, so StyleX keeps the class of every flag that is on.
const s = stylex.create({
  input: { color: "black" },
  disabled: { opacity: 0.5 },
  readOnly: { cursor: "default" },
  required: { textDecorationLine: "underline" },
});

const look = {
  input: (state) => [
    s.input,
    state.disabled && s.disabled,
    state.readOnly && s.readOnly,
    state.required && s.required,
  ],
} satisfies DateFieldStyle.Styles;

const Due = DateFieldStyle.styled(DateField, look);

// A second styles object that sets the property the first sets on the input.
const later = stylex.create({ input: { color: "navy" } });

const Relooked = DateFieldStyle.styled(DateField, look, { input: later.input });

const Props = Schema.Struct({
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
});

const task = (Styled: typeof Due) =>
  Html.component({
    name: "Task",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: { ...h.props, value: null, locale: "en-GB", name: "due" },
        onEmit: { Committed: () => undefined },
        view: (dateField) =>
          // The app's own classes: one on the builder it passes in, replaced by one chained after.
          h.div(
            dateField.input(h.input.class("before").attr("data-testid", "input")).class("after"),
          ),
      }),
  });

const Task = task(Due);

const input = Locator.testId("input");

// The input's classes, without the class the app chained on the part's result.
const inputClasses = (scene: Scene.Steps.Any) =>
  classesOf(scene.get(input)).filter((token) => token !== "after");

describe("DateFieldStyle.styled", () => {
  it.each([
    { props: {}, on: [] },
    { props: { disabled: true }, on: [s.disabled] },
    { props: { readOnly: true }, on: [s.readOnly] },
    { props: { required: true }, on: [s.required] },
    { props: { disabled: true, required: true }, on: [s.disabled, s.required] },
  ])("styles the input for $props", ({ props, on }) => {
    const scene = Scene.start(Task, props);

    expect(inputClasses(scene)).toEqual(tokensOf(s.input, on));
  });

  it("puts the class on the input, not on the span @effect/ui-kit draws around it", () => {
    const scene = Scene.start(Task, {});
    const [wrapper] = scene.root.children ?? [];

    expect(scene.get(input).tag).toBe("input");
    expect(wrapper?.tag).toBe("span");
    expect(wrapper?.children).toContain(scene.get(input));
    expect(wrapper?.attrs).not.toHaveProperty("class");
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(task(Relooked), { required: true });

    expect(inputClasses(scene)).toEqual(tokensOf(later.input, s.required));
    // The later style sets only the property the first sets, so it replaces that class.
    expect(tokensOf(s.input, later.input)).toEqual(tokensOf(later.input));
    expect(tokensOf(later.input)).not.toEqual(tokensOf(s.input));
  });

  it("keeps the input's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Task, {});

    expect(classesOf(scene.get(input))).toEqual(["after", ...tokensOf(s.input)].sort());
  });
});
