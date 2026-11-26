import { Field } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { FieldStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { display: "grid" },
  label: { fontSize: 14 },
  control: { minBlockSize: 44 },
  legend: { letterSpacing: 1 },
  group: { gap: 8 },
  focusWithin: { position: "relative" },
  member: { inlineSize: 40 },
  description: { lineHeight: 1.4 },
  error: { marginBlockStart: 4 },
  disabled: { opacity: 0.5 },
  invalid: { color: "crimson" },
  valid: { borderColor: "green" },
  touched: { fontStyle: "italic" },
  focused: { outlineStyle: "solid" },
  dirty: { fontWeight: 700 },
  filled: { backgroundColor: "white" },
});

const flags = (state: FieldStyle.State) => [
  state.disabled && s.disabled,
  state.invalid && s.invalid,
  state.valid && s.valid,
  state.touched && s.touched,
  state.focused && s.focused,
  state.dirty && s.dirty,
  state.filled && s.filled,
];

const parts = [
  "root",
  "label",
  "control",
  "legend",
  "group",
  "focusWithin",
  "member",
  "description",
  "error",
] as const;

const look = {
  root: (state) => [s.root, flags(state)],
  label: (state) => [s.label, flags(state)],
  control: (state) => [s.control, flags(state)],
  legend: (state) => [s.legend, flags(state)],
  group: (state) => [s.group, flags(state)],
  focusWithin: (state) => [s.focusWithin, flags(state)],
  member: (state) => [s.member, flags(state)],
  description: (state) => [s.description, flags(state)],
  error: (state) => [s.error, flags(state)],
} satisfies FieldStyle.Styles;

const Labelled = FieldStyle.styled(Field, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { display: "flex" },
  label: { fontSize: 16 },
  control: { minBlockSize: 48 },
  legend: { letterSpacing: 2 },
  group: { gap: 12 },
  focusWithin: { position: "static" },
  member: { inlineSize: 48 },
  description: { lineHeight: 1.6 },
  error: { marginBlockStart: 8 },
});

const Relooked = FieldStyle.styled(Field, look, {
  root: later.root,
  label: later.label,
  control: later.control,
  legend: later.legend,
  group: later.group,
  focusWithin: later.focusWithin,
  member: later.member,
  description: later.description,
  error: later.error,
});

const Props = Schema.Struct({
  disabled: Schema.optional(Schema.Boolean),
  invalid: Schema.optional(Schema.Boolean),
  dirty: Schema.optional(Schema.Boolean),
  filled: Schema.optional(Schema.Boolean),
});

// Every part at once, which no real field draws: one control, a group and a focusWithin wrapper.
const profile = (Styled: typeof Labelled) =>
  Html.component({
    name: "Profile",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: { ...h.props, described: true },
        view: (field) =>
          field.root(h.div.attr("data-testid", "root")).children(
            field.label(h.label.attr("data-testid", "label")),
            // The app's own classes: one on the builder it passes in, replaced by one chained after.
            field.control(h.input.class("before").attr("data-testid", "control")).class("after"),
            field.legend(h.span.attr("data-testid", "legend")),
            field
              .group(h.div.attr("data-testid", "group"))
              .children(field.member(h.input.attr("data-testid", "member"))),
            field.focusWithin(h.div.attr("data-testid", "focusWithin")),
            field.description(h.p.attr("data-testid", "description")),
            field.error(h.div.attr("data-testid", "error")),
          ),
      }),
  });

const Profile = profile(Labelled);

// A part's classes, without the class the app chained on the control.
const classes = (scene: Scene.Steps.Any, part: (typeof parts)[number]) =>
  classesOf(scene.get(Locator.testId(part))).filter((token) => token !== "after");

const withoutError = parts.filter((part) => part !== "error");

describe("FieldStyle.styled", () => {
  it.each([
    { props: {}, model: { focused: false, touched: false }, on: [] },
    { props: { invalid: false }, model: { focused: false, touched: false }, on: [s.valid] },
    { props: { dirty: true }, model: { focused: false, touched: false }, on: [s.dirty] },
    { props: { filled: true }, model: { focused: false, touched: false }, on: [s.filled] },
    { props: {}, model: { focused: false, touched: true }, on: [s.touched] },
    { props: {}, model: { focused: true, touched: false }, on: [s.focused] },
    // A disabled field shows no focus, keeps its verdict and draws no error.
    {
      props: { disabled: true, invalid: true },
      model: { focused: true, touched: true },
      on: [s.disabled, s.invalid, s.touched],
    },
  ])(
    "styles every part of a field with $props and $model, which draws no error",
    ({ props, model, on }) => {
      const scene = Scene.start(Profile, props).givenChild(Field, model);

      for (const part of withoutError) {
        expect(classes(scene, part), part).toEqual(tokensOf(s[part], on));
      }

      expect(scene.query(Locator.testId("error"))).toBeUndefined();
    },
  );

  it("styles every part of an invalid field, the error included", () => {
    const scene = Scene.start(Profile, { invalid: true, filled: true });

    for (const part of parts) {
      expect(classes(scene, part), part).toEqual(tokensOf(s[part], s.invalid, s.filled));
    }
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(profile(Relooked), { invalid: true });

    for (const part of parts) {
      expect(classes(scene, part), part).toEqual(tokensOf(later[part], s.invalid));
      // Each later style sets only the property the first sets, so it replaces that class.
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the control's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Profile, { dirty: true });

    expect(classesOf(scene.get(Locator.testId("control")))).toEqual(
      ["after", ...tokensOf(s.control, s.dirty)].sort(),
    );
  });
});
