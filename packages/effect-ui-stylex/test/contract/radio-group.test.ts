import { RadioGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { RadioGroupStyle } from "../../src/index.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { display: "grid" },
  radio: { cursor: "pointer" },
  indicator: { color: "black" },
  checked: { fontWeight: 700 },
  disabled: { opacity: 0.5 },
  readOnly: { fontStyle: "italic" },
  required: { textDecorationLine: "underline" },
  starting: { translate: "0 4px" },
  ending: { scale: "0.5" },
});

const flags = (state: RadioGroupStyle.RootState) => [
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
  state.required && s.required,
];

const look = {
  root: (state) => [s.root, flags(state)],
  radio: (state) => [s.radio, state.checked && s.checked, flags(state)],
  indicator: (state) => [
    s.indicator,
    state.checked && s.checked,
    flags(state),
    state.transitionStatus === "starting" && s.starting,
    state.transitionStatus === "ending" && s.ending,
  ],
} satisfies RadioGroupStyle.Styles;

const Storage = RadioGroupStyle.styled(RadioGroup, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { display: "flex" },
  radio: { cursor: "default" },
  indicator: { color: "navy" },
});

const Relooked = RadioGroupStyle.styled(RadioGroup, look, {
  root: later.root,
  radio: later.radio,
  indicator: later.indicator,
});

const values = ["ssd", "hdd", "tape"] as const;

// One item of each kind: plain, disabled on its own and read-only on its own.
const items = [
  { value: "ssd" },
  { value: "hdd", disabled: true },
  { value: "tape", readOnly: true },
];

const Props = Schema.Struct({
  value: Schema.NullOr(Schema.Literals(values)),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  keepMounted: Schema.optional(Schema.Boolean),
});

const picker = (Styled: typeof Storage) =>
  Html.component({
    name: "Picker",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const { keepMounted, ...props } = h.props;

      return Styled(h, {
        props: { ...props, items },
        onEmit: { Picked: () => undefined },
        view: (radioGroup) =>
          radioGroup.root(h.div.attr("data-testid", "root")).children(
            values.map((value) =>
              radioGroup
                .radio({
                  element: h.button.class("before").attr("data-testid", `radio-${value}`),
                  value,
                })
                .class("after")
                .children(
                  radioGroup.indicator({
                    element: h.span.attr("data-testid", `indicator-${value}`),
                    value,
                    keepMounted,
                  }),
                ),
            ),
          ),
      });
    },
  });

const Picker = picker(Storage);

// The Model of a group that showed `value` last, with its indicator in the page. A Scene expands
// a headless child from the Model its `init` gives the current props unless it is given one.
const showing = (value: (typeof values)[number]) => ({
  ...initialModel(RadioGroup, { value, items }),
  mounted: [value],
});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A radio's classes, without the class the app chained on the part's result.
const radioClasses = (scene: Scene.Steps.Any, value: (typeof values)[number]) =>
  classes(scene, `radio-${value}`).filter((token) => token !== "after");

describe("RadioGroupStyle.styled", () => {
  it("styles each radio by whether it is checked and by its own item's flags", () => {
    const scene = Scene.start(Picker, { value: "ssd" });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root));
    expect(radioClasses(scene, "ssd")).toEqual(tokensOf(s.radio, s.checked));
    expect(radioClasses(scene, "hdd")).toEqual(tokensOf(s.radio, s.disabled));
    expect(radioClasses(scene, "tape")).toEqual(tokensOf(s.radio, s.readOnly));
  });

  it("styles the indicator of the checked radio, and draws no other", () => {
    const scene = Scene.start(Picker, { value: "tape" });

    expect(classes(scene, "indicator-tape")).toEqual(tokensOf(s.indicator, s.checked, s.readOnly));
    expect(scene.query(Locator.testId("indicator-ssd"))).toBeUndefined();
  });

  it("styles the indicators kept mounted as their unchecked radios", () => {
    const scene = Scene.start(Picker, { value: "ssd", keepMounted: true });

    expect(classes(scene, "indicator-ssd")).toEqual(tokensOf(s.indicator, s.checked));
    expect(classes(scene, "indicator-hdd")).toEqual(tokensOf(s.indicator, s.disabled));
    expect(classes(scene, "indicator-tape")).toEqual(tokensOf(s.indicator, s.readOnly));
  });

  it.each([
    { props: { disabled: true }, on: [s.disabled] },
    { props: { readOnly: true }, on: [s.readOnly] },
    { props: { required: true }, on: [s.required] },
  ])("styles every part of a group with $props", ({ props, on }) => {
    const scene = Scene.start(Picker, { value: "ssd", ...props });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, on));
    expect(radioClasses(scene, "ssd")).toEqual(tokensOf(s.radio, s.checked, on));
    expect(classes(scene, "indicator-ssd")).toEqual(tokensOf(s.indicator, s.checked, on));
  });

  it("styles the indicator that enters and the one that leaves when another radio is picked", () => {
    const scene = Scene.start(Picker, { value: "tape" }).givenChild(RadioGroup, showing("ssd"));

    expect(classes(scene, "indicator-tape")).toEqual(
      tokensOf(s.indicator, s.checked, s.readOnly, s.starting),
    );

    expect(classes(scene, "indicator-ssd")).toEqual(tokensOf(s.indicator, s.ending));
    // The radios have no transition status of their own.
    expect(radioClasses(scene, "tape")).toEqual(tokensOf(s.radio, s.checked, s.readOnly));
    expect(radioClasses(scene, "ssd")).toEqual(tokensOf(s.radio));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(picker(Relooked), { value: "ssd" });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root));
    expect(radioClasses(scene, "ssd")).toEqual(tokensOf(later.radio, s.checked));
    expect(classes(scene, "indicator-ssd")).toEqual(tokensOf(later.indicator, s.checked));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "radio", "indicator"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a radio's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Picker, { value: "ssd" });

    expect(classes(scene, "radio-hdd")).toEqual(["after", ...tokensOf(s.radio, s.disabled)].sort());
  });
});
